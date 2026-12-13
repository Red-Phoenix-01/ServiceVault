import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, readSession, setSessionExpiredHandler } from "@/src/servicevault";
import type { EquipmentCategory, EquipmentItem, ServiceCaseItem, User } from "@/src/types";
import { BottomBar, C, ErrorBanner, Header, styles } from "@/src/components";
import { AuthScreen } from "@/src/screens/AuthScreen";
import { DashboardScreen } from "@/src/screens/DashboardScreen";
import { EquipmentScreen } from "@/src/screens/EquipmentScreen";
import { CasesScreen } from "@/src/screens/CasesScreen";
import { DiagnosisScreen } from "@/src/screens/DiagnosisScreen";
import { AssistantScreen } from "@/src/screens/AssistantScreen";
import {
  AdminScreen,
  KnowledgeScreen,
  NotificationsScreen,
  ReviewScreen,
} from "@/src/screens/KnowledgeReviewAdminScreens";

export default function Index() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [showNotifications, setShowNotifications] = useState(false);

  const [categories, setCategories] = useState<EquipmentCategory[]>([]);
  const [dashboard, setDashboard] = useState<any>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Cross-screen navigation context
  const [openCaseId, setOpenCaseId] = useState<string | null>(null);
  const [createReqEquipment, setCreateReqEquipment] = useState<EquipmentItem | null>(null);
  const [diagnosisCase, setDiagnosisCase] = useState<ServiceCaseItem | null>(null);
  const [assistantEquipment, setAssistantEquipment] = useState<EquipmentItem | null>(null);
  const [assistantCase, setAssistantCase] = useState<ServiceCaseItem | null>(null);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setDashboard(null);
      setTab("dashboard");
      setShowNotifications(false);
      setError("Your session expired. Please sign in again.");
    });

    readSession()
      .then(async (session) => {
        setUser(session);
        if (session) {
          await bootstrapWorkspace();
        }
      })
      .finally(() => setBooting(false));

    return () => setSessionExpiredHandler(null);
  }, []);

  async function bootstrapWorkspace() {
    setBusy(true);
    setError("");
    try {
      const [catRes, dashRes] = await Promise.all([api.categories(), api.dashboard()]);
      setCategories(catRes.items || []);
      setDashboard(dashRes);
      setUnreadNotifications(dashRes?.unread_notifications || 0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshDashboard() {
    setBusy(true);
    setError("");
    try {
      const dashRes = await api.dashboard();
      setDashboard(dashRes);
      setUnreadNotifications(dashRes?.unread_notifications || 0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshCategories() {
    try {
      const catRes = await api.categories();
      setCategories(catRes.items || []);
    } catch {
      // Keep previous list on transient error
    }
  }

  async function handleAuthenticated(loggedInUser: User) {
    setUser(loggedInUser);
    setTab("dashboard");
    setShowNotifications(false);
    await bootstrapWorkspace();
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setDashboard(null);
    setTab("dashboard");
    setShowNotifications(false);
    setError("");
  }

  function navigateTab(next: string) {
    setShowNotifications(false);
    setTab(next);
    if (next === "dashboard") {
      refreshDashboard();
    }
  }

  function openCase(caseId: string) {
    setShowNotifications(false);
    setOpenCaseId(caseId);
    setTab("cases");
  }

  if (booting) {
    return (
      <View style={[styles.root, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={C.orange} size="large" />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: 104 + insets.bottom,
          paddingHorizontal: width > 640 ? 32 : 16,
          maxWidth: 900,
          width: "100%",
          alignSelf: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <Header
          user={user}
          onLogout={handleLogout}
          unreadCount={unreadNotifications}
          onOpenNotifications={() => setShowNotifications(!showNotifications)}
          onOpenAssistant={() => navigateTab("assistant")}
        />
        {error ? <ErrorBanner message={error} /> : null}

        {showNotifications ? (
          <NotificationsScreen
            onBack={() => setShowNotifications(false)}
            onOpenCase={openCase}
            onUnreadChanged={setUnreadNotifications}
          />
        ) : (
          <>
            {tab === "dashboard" && (
              <DashboardScreen
                user={user}
                data={dashboard}
                busy={busy}
                onRefresh={refreshDashboard}
                onOpenCase={openCase}
                onOpenCases={() => navigateTab("cases")}
                onOpenEquipment={() => navigateTab("equipment")}
                onCreateRequest={() => navigateTab("cases")}
                onStartDiagnosis={() => {
                  setDiagnosisCase(null);
                  navigateTab("diagnose");
                }}
                onOpenAssistant={() => navigateTab("assistant")}
                onOpenReviews={() => navigateTab("review")}
                onOpenAdmin={() => navigateTab("admin")}
              />
            )}

            {tab === "equipment" && (
              <EquipmentScreen
                user={user}
                categories={categories}
                onRequestService={(eq) => {
                  setCreateReqEquipment(eq);
                  navigateTab("cases");
                }}
                onAskAssistant={(eq) => {
                  setAssistantEquipment(eq);
                  navigateTab("assistant");
                }}
                onOpenCase={openCase}
              />
            )}

            {tab === "cases" && (
              <CasesScreen
                user={user}
                categories={categories}
                initialCaseId={openCaseId}
                initialCreateEquipment={createReqEquipment}
                onClearInitial={() => {
                  setOpenCaseId(null);
                  setCreateReqEquipment(null);
                }}
                onRunDiagnosisForCase={(sc) => {
                  setDiagnosisCase(sc);
                  navigateTab("diagnose");
                }}
                onAskAssistantForCase={(sc) => {
                  setAssistantCase(sc);
                  navigateTab("assistant");
                }}
              />
            )}

            {tab === "diagnose" && (
              <DiagnosisScreen
                user={user}
                categories={categories}
                linkedCase={diagnosisCase}
                onClearLinkedCase={() => setDiagnosisCase(null)}
                onDone={(caseId) => {
                  setDiagnosisCase(null);
                  if (caseId) {
                    openCase(caseId);
                  } else {
                    navigateTab("dashboard");
                  }
                }}
              />
            )}

            {tab === "assistant" && (
              <AssistantScreen
                user={user}
                categories={categories}
                initialEquipment={assistantEquipment}
                initialCase={assistantCase}
                onClearInitial={() => {
                  setAssistantEquipment(null);
                  setAssistantCase(null);
                }}
                onOpenCase={openCase}
              />
            )}

            {tab === "knowledge" && <KnowledgeScreen user={user} categories={categories} />}

            {tab === "review" && (
              <ReviewScreen user={user} onOpenCase={openCase} onReviewed={refreshDashboard} />
            )}

            {tab === "admin" && (
              <AdminScreen user={user} categories={categories} onCategoriesUpdated={refreshCategories} />
            )}
          </>
        )}
      </ScrollView>

      <BottomBar
        active={tab}
        onChange={navigateTab}
        reviewCount={dashboard?.metrics?.pending_reviews || 0}
        role={user.role}
      />
    </View>
  );
}
