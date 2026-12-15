import { useState, type ReactNode } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BottomBar,
  Icon,
  ThemeToggle,
  type IconName,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";
import type { Role, User } from "@/src/types";

type NavItem = {
  key: string;
  label: string;
  icon: IconName;
  group: "WORKSPACE" | "OPERATIONS" | "INTELLIGENCE" | "GOVERNANCE";
};

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  customer: [
    { key: "dashboard", label: "Overview", icon: "view-dashboard-outline", group: "WORKSPACE" },
    { key: "equipment", label: "My Equipment", icon: "devices", group: "OPERATIONS" },
    { key: "cases", label: "Service Requests", icon: "clipboard-text-outline", group: "OPERATIONS" },
    { key: "assistant", label: "AI Help", icon: "robot-outline", group: "INTELLIGENCE" },
    { key: "knowledge", label: "Knowledge Base", icon: "book-open-variant", group: "INTELLIGENCE" },
  ],
  technician: [
    { key: "dashboard", label: "Workspace", icon: "view-dashboard-outline", group: "WORKSPACE" },
    { key: "cases", label: "Assigned Cases", icon: "clipboard-text-outline", group: "OPERATIONS" },
    { key: "diagnose", label: "Guided Diagnosis", icon: "stethoscope", group: "OPERATIONS" },
    { key: "equipment", label: "Equipment", icon: "devices", group: "OPERATIONS" },
    { key: "passport", label: "Equipment Passport", icon: "qrcode-scan", group: "OPERATIONS" },
    { key: "assistant", label: "AI Support", icon: "robot-outline", group: "INTELLIGENCE" },
    { key: "knowledge", label: "Knowledge Base", icon: "book-open-variant", group: "INTELLIGENCE" },
  ],
  senior: [
    { key: "dashboard", label: "Overview", icon: "view-dashboard-outline", group: "WORKSPACE" },
    { key: "review", label: "Review Queue", icon: "shield-check-outline", group: "OPERATIONS" },
    { key: "cases", label: "Service Cases", icon: "clipboard-text-outline", group: "OPERATIONS" },
    { key: "diagnose", label: "Guided Diagnosis", icon: "stethoscope", group: "OPERATIONS" },
    { key: "equipment", label: "Equipment", icon: "devices", group: "OPERATIONS" },
    { key: "passport", label: "Equipment Passport", icon: "qrcode-scan", group: "OPERATIONS" },
    { key: "assistant", label: "AI Support", icon: "robot-outline", group: "INTELLIGENCE" },
    { key: "knowledge", label: "Knowledge Base", icon: "book-open-variant", group: "INTELLIGENCE" },
  ],
  manager: [
    { key: "dashboard", label: "Operations", icon: "chart-box-outline", group: "WORKSPACE" },
    { key: "cases", label: "Service Cases", icon: "clipboard-text-outline", group: "OPERATIONS" },
    { key: "review", label: "Review Queue", icon: "shield-check-outline", group: "OPERATIONS" },
    { key: "equipment", label: "Equipment", icon: "devices", group: "OPERATIONS" },
    { key: "passport", label: "Equipment Passport", icon: "qrcode-scan", group: "OPERATIONS" },
    { key: "diagnose", label: "Diagnostics", icon: "stethoscope", group: "OPERATIONS" },
    { key: "assistant", label: "AI Support", icon: "robot-outline", group: "INTELLIGENCE" },
    { key: "knowledge", label: "Knowledge Base", icon: "book-open-variant", group: "INTELLIGENCE" },
    { key: "admin", label: "Admin & Staff", icon: "account-cog-outline", group: "GOVERNANCE" },
  ],
};

const PAGE_META: Record<string, { title: string; mobileTitle: string; subtitle: string }> = {
  dashboard: {
    title: "Operations Overview",
    mobileTitle: "Overview",
    subtitle: "Real-time equipment status, service queues, and workflow activity.",
  },
  equipment: {
    title: "Equipment Vault",
    mobileTitle: "Equipment",
    subtitle: "Registered assets, diagnostic coverage, and maintenance logs.",
  },
  passport: {
    title: "Equipment Passport",
    mobileTitle: "Passport",
    subtitle: "Staff QR identity scanner, printable equipment labels, and full service history.",
  },
  cases: {
    title: "Service Cases",
    mobileTitle: "Cases",
    subtitle: "End-to-end maintenance intake, dispatch, field work, and resolution.",
  },
  diagnose: {
    title: "Guided Diagnosis",
    mobileTitle: "Diagnosis",
    subtitle: "Structured symptom intake, root-cause ranking, and field checks.",
  },
  assistant: {
    title: "ServiceVault AI Assistant",
    mobileTitle: "AI Assistant",
    subtitle: "Equipment-aware troubleshooting grounded in verified knowledge and history.",
  },
  knowledge: {
    title: "Knowledge Base",
    mobileTitle: "Knowledge",
    subtitle: "Published repair procedures, safety advisories, and verified solutions.",
  },
  review: {
    title: "Senior Verification Queue",
    mobileTitle: "Review Queue",
    subtitle: "Approve technician resolutions, field signals, and knowledge articles.",
  },
  admin: {
    title: "Operations & Administration",
    mobileTitle: "Admin & Staff",
    subtitle: "Staff invitations, role governance, categories, and operational analytics.",
  },
  notifications: {
    title: "Notifications",
    mobileTitle: "Notifications",
    subtitle: "Case assignments, status transitions, and review alerts.",
  },
};

function getInitials(name?: string): string {
  if (!name) return "SV";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getRoleBadgeLabel(role?: Role): string {
  switch (role) {
    case "senior":
      return "SENIOR TECH";
    case "manager":
      return "MANAGER";
    case "technician":
      return "TECHNICIAN";
    default:
      return "CUSTOMER";
  }
}

export function AppShell({
  user,
  activeTab,
  showNotifications,
  unreadNotifications,
  reviewCount,
  onNavigate,
  onToggleNotifications,
  onLogout,
  children,
}: {
  user: User;
  activeTab: string;
  showNotifications: boolean;
  unreadNotifications: number;
  reviewCount: number;
  onNavigate: (tab: string) => void;
  onToggleNotifications: () => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user.role] || NAV_BY_ROLE.customer;
  const groups: NavItem["group"][] = ["WORKSPACE", "OPERATIONS", "INTELLIGENCE", "GOVERNANCE"];

  const metaKey = showNotifications ? "notifications" : activeTab;
  const baseMeta = PAGE_META[metaKey] || PAGE_META.dashboard;
  const pageTitle =
    metaKey === "dashboard"
      ? user.role === "customer"
        ? "Customer Service Hub"
        : user.role === "technician"
          ? "Field Technician Workspace"
          : user.role === "senior"
            ? "Senior Technical Review"
            : "Service Operations Overview"
      : baseMeta.title;

  const mobilePageTitle =
    metaKey === "dashboard"
      ? user.role === "customer"
        ? "Service Hub"
        : user.role === "technician"
          ? "Field Queue"
          : user.role === "senior"
            ? "Senior Review"
            : "Operations"
      : baseMeta.mobileTitle;

  const initials = getInitials(user.name);
  const roleLabel = getRoleBadgeLabel(user.role);

  function handleSelectNav(key: string) {
    setDrawerOpen(false);
    onNavigate(key);
  }

  function renderNavGroups(collapsed: boolean, inDrawer = false) {
    return groups.map((group) => {
      const groupItems = navItems.filter((item) => item.group === group);
      if (groupItems.length === 0) return null;

      return (
        <View key={group} style={s.navGroup}>
          {!collapsed && <Text style={s.navGroupLabel}>{group}</Text>}
          {groupItems.map((item) => {
            const isActive = !showNotifications && activeTab === item.key;
            const badge = item.key === "review" && reviewCount > 0 ? reviewCount : 0;

            return (
              <Pressable
                key={item.key}
                testID={inDrawer ? `drawer-tab-${item.key}` : `tab-${item.key}`}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => handleSelectNav(item.key)}
                style={({ pressed, hovered }: any) => [
                  s.navItem,
                  collapsed && s.navItemCollapsed,
                  isActive && s.navItemActive,
                  hovered && !isActive && s.navItemHover,
                  pressed && s.pressed,
                ]}
              >
                {isActive && <View style={s.activeRail} />}
                <View style={s.navIconWrap}>
                  <Icon
                    name={item.icon}
                    size={20}
                    color={isActive ? colors.orange : colors.muted}
                  />
                  {collapsed && badge > 0 && (
                    <View style={s.collapsedBadge}>
                      <Text style={s.badgeText}>{badge > 9 ? "9+" : badge}</Text>
                    </View>
                  )}
                </View>
                {!collapsed && (
                  <>
                    <Text
                      style={[s.navLabel, isActive && s.navLabelActive]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {badge > 0 && (
                      <View style={s.navBadge}>
                        <Text style={s.badgeText}>{badge}</Text>
                      </View>
                    )}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      );
    });
  }

  if (isDesktop) {
    return (
      <View style={s.desktopShell}>
        {/* Left Collapsible Enterprise Sidebar */}
        <View style={[s.sidebar, sidebarCollapsed && s.sidebarCollapsed]}>
          <View style={[s.sidebarBrandRow, sidebarCollapsed && s.sidebarBrandRowCollapsed]}>
            <View style={s.brandMark}>
              <Icon name="shield-lock" size={18} color="#FFFFFF" />
            </View>
            {!sidebarCollapsed && (
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.brandName} numberOfLines={1}>SERVICEVAULT</Text>
                <Text style={s.brandTag} numberOfLines={1}>ENTERPRISE OPS</Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              onPress={() => setSidebarCollapsed((c) => !c)}
              style={({ hovered, pressed }: any) => [
                s.collapseBtn,
                hovered && s.iconBtnHover,
                pressed && s.pressed,
              ]}
            >
              <Icon
                name={sidebarCollapsed ? "chevron-right" : "chevron-left"}
                size={18}
                color={colors.muted}
              />
            </Pressable>
          </View>

          <ScrollView
            style={s.sidebarScroll}
            contentContainerStyle={s.sidebarScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {renderNavGroups(sidebarCollapsed)}
          </ScrollView>

          <View style={s.sidebarFooter}>
            <View style={[s.userCard, sidebarCollapsed && s.userCardCollapsed]}>
              <View style={s.avatarCircle}>
                <Text style={s.avatarText}>{initials}</Text>
              </View>
              {!sidebarCollapsed && (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.userName} numberOfLines={1}>{user.name}</Text>
                  <Text style={s.userTitle} numberOfLines={1}>
                    {user.title || roleLabel}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Right Main Column: Sticky Top Header + Spacious Workspace */}
        <View style={s.mainColumn}>
          <View style={s.topBar}>
            <View style={s.topBarLeft}>
              <Text style={s.topBarTitle} numberOfLines={1}>{pageTitle}</Text>
              <Text style={s.topBarSubtitle} numberOfLines={1}>{baseMeta.subtitle}</Text>
            </View>

            <View style={s.topBarRight}>
              {activeTab !== "assistant" && !showNotifications && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open AI Assistant"
                  onPress={() => handleSelectNav("assistant")}
                  style={({ hovered, pressed }: any) => [
                    s.aiShortcutBtn,
                    hovered && s.aiShortcutBtnHover,
                    pressed && s.pressed,
                  ]}
                >
                  <Icon name="robot-outline" size={16} color={colors.orange} />
                  <Text style={s.aiShortcutText}>AI Help</Text>
                </Pressable>
              )}

              <ThemeToggle compact={false} />

              <Pressable
                testID="notifications-button"
                accessibilityRole="button"
                accessibilityLabel="Notifications"
                onPress={onToggleNotifications}
                style={({ hovered, pressed }: any) => [
                  s.iconBtn,
                  showNotifications && s.iconBtnActive,
                  hovered && s.iconBtnHover,
                  pressed && s.pressed,
                ]}
              >
                <Icon
                  name="bell-outline"
                  size={19}
                  color={showNotifications || unreadNotifications > 0 ? colors.orange : colors.muted}
                />
                {unreadNotifications > 0 && (
                  <View style={s.topBadge}>
                    <Text style={s.badgeText}>
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </Text>
                  </View>
                )}
              </Pressable>

              <View style={s.identityPill}>
                <View style={s.identityDot} />
                <Text style={s.identityRole}>{roleLabel}</Text>
              </View>

              <Pressable
                testID="logout-button"
                accessibilityRole="button"
                accessibilityLabel="Log out"
                onPress={onLogout}
                style={({ hovered, pressed }: any) => [
                  s.logoutBtn,
                  hovered && s.logoutBtnHover,
                  pressed && s.pressed,
                ]}
              >
                <Icon name="logout-variant" size={17} color={colors.soft} />
                <Text style={s.logoutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={s.desktopContent}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    );
  }

  // Tablet / Mobile Responsive Shell
  return (
    <View style={s.mobileShell}>
      <View style={[s.mobileHeader, { paddingTop: Math.max(insets.top, 8) }]}>
        <View style={s.mobileHeaderLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
            onPress={() => setDrawerOpen(true)}
            style={({ pressed }: any) => [s.iconBtn, pressed && s.pressed]}
          >
            <Icon name="menu" size={20} color={colors.text} />
          </Pressable>
          <View style={s.brandMarkSmall}>
            <Icon name="shield-lock" size={15} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.mobileHeaderTitle} numberOfLines={1}>{mobilePageTitle}</Text>
            <Text style={s.mobileHeaderRole} numberOfLines={1}>
              {user.name} · {roleLabel}
            </Text>
          </View>
        </View>

        <View style={s.mobileHeaderActions}>
          <ThemeToggle compact />
          <Pressable
            testID="notifications-button"
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={onToggleNotifications}
            style={({ pressed }: any) => [
              s.iconBtn,
              showNotifications && s.iconBtnActive,
              pressed && s.pressed,
            ]}
          >
            <Icon
              name="bell-outline"
              size={18}
              color={showNotifications || unreadNotifications > 0 ? colors.orange : colors.muted}
            />
            {unreadNotifications > 0 && (
              <View style={s.topBadge}>
                <Text style={s.badgeText}>
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </Text>
              </View>
            )}
          </Pressable>
          <Pressable
            testID="logout-button"
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={onLogout}
            style={({ pressed }: any) => [s.iconBtn, pressed && s.pressed]}
          >
            <Icon name="logout-variant" size={18} color={colors.muted} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.mobileContent}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>

      <BottomBar
        active={activeTab}
        onChange={handleSelectNav}
        reviewCount={reviewCount}
        role={user.role}
      />

      {/* Slide-over Navigation Drawer for Mobile / Tablet */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={s.drawerBackdrop}>
          <View style={[s.drawerPanel, { paddingTop: Math.max(insets.top + 12, 20), paddingBottom: Math.max(insets.bottom + 12, 20) }]}>
            <View style={s.drawerHeader}>
              <View style={s.drawerBrand}>
                <View style={s.brandMark}>
                  <Icon name="shield-lock" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={s.brandName}>SERVICEVAULT</Text>
                  <Text style={s.brandTag}>{roleLabel}</Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close menu"
                onPress={() => setDrawerOpen(false)}
                style={s.iconBtn}
              >
                <Icon name="close" size={20} color={colors.soft} />
              </Pressable>
            </View>

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {renderNavGroups(false, true)}
            </ScrollView>

            <View style={s.drawerFooter}>
              <View style={s.userCard}>
                <View style={s.avatarCircle}>
                  <Text style={s.avatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.userName} numberOfLines={1}>{user.name}</Text>
                  <Text style={s.userTitle} numberOfLines={1}>{user.email}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10, alignItems: "center", justifyContent: "space-between" }}>
                <ThemeToggle compact={false} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign out"
                  onPress={() => { setDrawerOpen(false); onLogout(); }}
                  style={s.logoutBtn}
                >
                  <Icon name="logout-variant" size={17} color={colors.soft} />
                  <Text style={s.logoutText}>Sign out</Text>
                </Pressable>
              </View>
            </View>
          </View>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const webTransition =
    Platform.OS === "web"
      ? ({
          transitionProperty: "background-color, border-color, opacity",
          transitionDuration: "140ms",
          cursor: "pointer",
        } as any)
      : {};

  return {
    desktopShell: {
      flex: 1,
      flexDirection: "row" as const,
      backgroundColor: colors.bg,
    },
    sidebar: {
      width: 256,
      backgroundColor: colors.sidebarBg,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      justifyContent: "space-between" as const,
    },
    sidebarCollapsed: {
      width: 76,
    },
    sidebarBrandRow: {
      height: 64,
      paddingHorizontal: 16,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    sidebarBrandRowCollapsed: {
      paddingHorizontal: 10,
      justifyContent: "space-between" as const,
      gap: 4,
    },
    brandMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.orange,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    brandMarkSmall: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: colors.orange,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    brandName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "900" as const,
      letterSpacing: 1.2,
    },
    brandTag: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "800" as const,
      letterSpacing: 0.9,
      marginTop: 1,
    },
    collapseBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      ...webTransition,
    },
    sidebarScroll: {
      flex: 1,
    },
    sidebarScrollContent: {
      paddingVertical: 14,
      paddingHorizontal: 10,
      gap: 16,
    },
    navGroup: {
      gap: 4,
    },
    navGroupLabel: {
      color: colors.subtle,
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 1.1,
      paddingHorizontal: 10,
      marginBottom: 4,
    },
    navItem: {
      position: "relative" as const,
      minHeight: 42,
      borderRadius: 10,
      paddingHorizontal: 12,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 11,
      ...webTransition,
    },
    navItemCollapsed: {
      justifyContent: "center" as const,
      paddingHorizontal: 0,
    },
    navItemActive: {
      backgroundColor: colors.orangeSoft,
    },
    navItemHover: {
      backgroundColor: colors.surfaceHover,
    },
    activeRail: {
      position: "absolute" as const,
      left: 0,
      top: 8,
      bottom: 8,
      width: 3,
      borderRadius: 2,
      backgroundColor: colors.orange,
    },
    navIconWrap: {
      position: "relative" as const,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    navLabel: {
      flex: 1,
      color: colors.soft,
      fontSize: 13,
      fontWeight: "600" as const,
    },
    navLabelActive: {
      color: colors.orangeText,
      fontWeight: "800" as const,
    },
    navBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      paddingHorizontal: 6,
      backgroundColor: colors.red,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    collapsedBadge: {
      position: "absolute" as const,
      right: -7,
      top: -6,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      backgroundColor: colors.red,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    badgeText: {
      color: "#FFFFFF",
      fontSize: 9,
      fontWeight: "900" as const,
    },
    sidebarFooter: {
      padding: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    userCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      padding: 8,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    userCardCollapsed: {
      justifyContent: "center" as const,
      padding: 6,
    },
    avatarCircle: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    avatarText: {
      color: colors.orangeText,
      fontSize: 12,
      fontWeight: "900" as const,
    },
    userName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800" as const,
    },
    userTitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 1,
    },
    mainColumn: {
      flex: 1,
      minWidth: 0,
      backgroundColor: colors.bg,
    },
    topBar: {
      height: 64,
      paddingHorizontal: 28,
      backgroundColor: colors.topBarBg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 16,
    },
    topBarLeft: {
      flex: 1,
      minWidth: 0,
    },
    topBarTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "800" as const,
      letterSpacing: -0.3,
    },
    topBarSubtitle: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 1,
    },
    topBarRight: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
    },
    aiShortcutBtn: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      ...webTransition,
    },
    aiShortcutBtnHover: {
      borderColor: colors.orange,
    },
    aiShortcutText: {
      color: colors.orangeText,
      fontSize: 12,
      fontWeight: "800" as const,
    },
    iconBtn: {
      position: "relative" as const,
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      ...webTransition,
    },
    iconBtnActive: {
      borderColor: colors.orangeBorder,
      backgroundColor: colors.orangeSoft,
    },
    iconBtnHover: {
      borderColor: colors.orangeBorder,
      backgroundColor: colors.surfaceHover,
    },
    topBadge: {
      position: "absolute" as const,
      right: -4,
      top: -4,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      backgroundColor: colors.red,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    identityPill: {
      minHeight: 36,
      paddingHorizontal: 11,
      borderRadius: 10,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 7,
    },
    identityDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.green,
    },
    identityRole: {
      color: colors.soft,
      fontSize: 11,
      fontWeight: "800" as const,
      letterSpacing: 0.5,
    },
    logoutBtn: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      ...webTransition,
    },
    logoutBtnHover: {
      borderColor: colors.redBorder,
      backgroundColor: colors.redSoft,
    },
    logoutText: {
      color: colors.soft,
      fontSize: 12,
      fontWeight: "700" as const,
    },
    desktopContent: {
      paddingHorizontal: 28,
      paddingTop: 24,
      paddingBottom: 40,
      maxWidth: 1360,
      width: "100%" as const,
      alignSelf: "center" as const,
    },
    mobileShell: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    mobileHeader: {
      paddingHorizontal: 14,
      paddingBottom: 10,
      backgroundColor: colors.topBarBg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 8,
    },
    mobileHeaderLeft: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 9,
    },
    mobileHeaderTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800" as const,
    },
    mobileHeaderRole: {
      color: colors.muted,
      fontSize: 11,
    },
    mobileHeaderActions: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
    },
    mobileContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 28,
      width: "100%" as const,
    },
    drawerBackdrop: {
      flex: 1,
      flexDirection: "row" as const,
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    drawerPanel: {
      width: 285,
      maxWidth: "82%" as const,
      backgroundColor: colors.sidebarBg,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      paddingHorizontal: 14,
      gap: 14,
    },
    drawerHeader: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    drawerBrand: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
    },
    drawerFooter: {
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    pressed: {
      opacity: 0.78,
    },
  };
}
