import { useState } from "react";
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, saveSession, User } from "@/src/servicevault";
import { LOGIN, REGISTER } from "@/constants/testIds";
import {
  Button,
  Card,
  ErrorBanner,
  Field,
  Icon,
  PasswordStrengthMeter,
  ThemeToggle,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

type AuthMode = "login" | "register" | "invite";

const HERO_IMAGE = require("@/assets/images/tech-hero.jpg");
const DOMAINS = [
  { label: "HVAC", icon: "air-conditioner" },
  { label: "Appliances", icon: "home-automation" },
  { label: "Electrical", icon: "flash-outline" },
  { label: "Industrial", icon: "factory" },
  { label: "IT Systems", icon: "laptop" },
] as const;

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const { colors } = useTheme();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 840;

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
  }

  async function handleSubmit() {
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      if (mode === "login") {
        const res = await api.login(email.trim(), password);
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      } else if (mode === "register") {
        if (!name.trim()) throw new Error("Full name is required.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      } else {
        if (!inviteCode.trim()) throw new Error("Invitation code is required.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const res = await api.acceptInvite({
          invite_code: inviteCode.trim(),
          name: name.trim() || undefined,
          password,
          phone: phone.trim() || undefined,
        });
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit =
    mode === "login"
      ? Boolean(email.trim() && password)
      : mode === "register"
        ? Boolean(name.trim() && email.trim() && password.length >= 8)
        : Boolean(inviteCode.trim() && password.length >= 8);

  const authCard = (
    <Card style={[local.card, isWide ? local.cardWide : local.cardMobile]}>
      <View style={local.modeRow}>
        {(
          [
            { key: "login", label: "Sign In", compactLabel: "Sign In" },
            { key: "register", label: "Customer Sign Up", compactLabel: "Sign Up" },
            { key: "invite", label: "Staff Invite", compactLabel: "Staff Invite" },
          ] as const
        ).map((m) => {
          const active = mode === m.key;
          return (
            <Pressable
              key={m.key}
              testID={
                m.key === "register"
                  ? LOGIN.registerLink
                  : m.key === "login"
                    ? REGISTER.loginLink
                    : "auth-invite-tab"
              }
              onPress={() => switchMode(m.key)}
              style={({ pressed, hovered }: any) => [
                local.modeTab,
                active && local.modeTabActive,
                hovered && !active && local.modeTabHover,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  local.modeText,
                  width < 420 && { fontSize: 11 },
                  active && local.modeTextActive,
                ]}
              >
                {width < 410 ? m.compactLabel : m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={local.eyebrow}>
        {mode === "login"
          ? "SECURE WORKSPACE"
          : mode === "register"
            ? "CUSTOMER REGISTRATION"
            : "STAFF ONBOARDING"}
      </Text>
      <Text style={local.title}>
        {mode === "login"
          ? "Welcome back."
          : mode === "register"
            ? "Create your account."
            : "Activate staff invite."}
      </Text>
      <Text style={local.copy}>
        {mode === "login"
          ? "Sign in with your ServiceVault credentials."
          : mode === "register"
            ? "Register as a customer to manage equipment, request maintenance, and use AI triage."
            : "Enter the invitation code issued by your Service Operations Manager."}
      </Text>

      {mode === "invite" && (
        <Field
          label="INVITATION CODE"
          value={inviteCode}
          onChangeText={setInviteCode}
          placeholder="e.g. SV-INV-XXXXXX"
          autoCapitalize="none"
        />
      )}

      {(mode === "register" || mode === "invite") && (
        <Field
          testID={REGISTER.nameInput}
          label={mode === "invite" ? "FULL NAME (OPTIONAL OVERRIDE)" : "FULL NAME"}
          value={name}
          onChangeText={setName}
          placeholder="Your full name"
          autoCapitalize="words"
        />
      )}

      {(mode === "login" || mode === "register") && (
        <Field
          testID={mode === "login" ? LOGIN.emailInput : REGISTER.emailInput}
          label="EMAIL ADDRESS"
          value={email}
          onChangeText={setEmail}
          placeholder="you@company.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
      )}

      {(mode === "register" || mode === "invite") && (
        <Field
          label="PHONE NUMBER (OPTIONAL)"
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 98765 43210"
          keyboardType="phone-pad"
        />
      )}

      <Field
        testID={mode === "login" ? LOGIN.passwordInput : REGISTER.passwordInput}
        label={mode === "login" ? "PASSWORD" : "PASSWORD (MIN 8 CHARACTERS)"}
        value={password}
        onChangeText={setPassword}
        placeholder="Enter password"
        secureTextEntry
      />

      {(mode === "register" || mode === "invite") && (
        <PasswordStrengthMeter password={password} />
      )}

      {error ? <ErrorBanner message={error} /> : null}

      <Button
        testID={mode === "login" ? LOGIN.submitButton : REGISTER.submitButton}
        label={
          busy
            ? "Authenticating..."
            : mode === "login"
              ? "Sign in to ServiceVault"
              : mode === "register"
                ? "Create customer account"
                : "Activate staff account"
        }
        onPress={handleSubmit}
        icon="arrow-right"
        disabled={busy || !canSubmit}
      />
    </Card>
  );

  if (isWide) {
    return (
      <View style={local.desktopRoot}>
        <Image
          source={HERO_IMAGE}
          resizeMode="cover"
          style={local.heroBgImage}
          accessibilityIgnoresInvertColors
        />
        <LinearGradient
          colors={[
            "rgba(11, 15, 20, 0.82)",
            "rgba(13, 18, 24, 0.68)",
            "rgba(11, 15, 20, 0.90)",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={local.heroOverlay}
        />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              local.desktopScroll,
              { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 24) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={local.desktopTopBar}>
              <View style={local.desktopBrandInline}>
                <View style={local.logoBadgeSmall}>
                  <Icon name="shield-lock" size={18} color="#FFFFFF" />
                </View>
                <Text style={local.heroBrandWordmark}>SERVICEVAULT</Text>
              </View>
              <ThemeToggle compact={false} />
            </View>

            <View style={local.desktopColumns}>
              <View style={local.heroEditorial}>
                <View style={local.heroEyebrowPill}>
                  <View style={local.heroEyebrowDot} />
                  <Text style={local.heroEyebrowText}>
                    MULTI-SERVICE MAINTENANCE & DIAGNOSTIC PLATFORM
                  </Text>
                </View>

                <Text style={local.heroHeadline}>
                  Smarter Diagnostics.{"\n"}Reliable Service.{"\n"}One Platform.
                </Text>

                <Text style={local.heroSubcopy}>
                  Unified equipment tracking, guided root-cause diagnostics, AI-assisted field triage, and verified repair intelligence for service teams and facility owners.
                </Text>

                <View style={local.domainRow}>
                  {DOMAINS.map((domain) => (
                    <View key={domain.label} style={local.domainChip}>
                      <Icon name={domain.icon} size={13} color="#FDBA74" />
                      <Text style={local.domainChipText}>{domain.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={local.desktopFormCol}>
                {authCard}
                <Text style={local.desktopFooter}>
                  SERVICEVAULT · HVAC · APPLIANCES · ELECTRICAL · INDUSTRIAL · IT
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={local.mobileRoot}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          local.mobileScroll,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[local.mobileHeroBanner, { paddingTop: Math.max(insets.top + 12, 20) }]}>
          <Image
            source={HERO_IMAGE}
            resizeMode="cover"
            style={local.heroBgImage}
            accessibilityIgnoresInvertColors
          />
          <LinearGradient
            colors={[
              "rgba(12, 16, 21, 0.56)",
              "rgba(12, 16, 21, 0.78)",
              colors.bg,
            ]}
            locations={[0, 0.62, 1]}
            style={local.heroOverlay}
          />

          <View style={local.mobileHeroTopRow}>
            <View style={local.desktopBrandInline}>
              <View style={local.logoBadgeSmall}>
                <Icon name="shield-lock" size={18} color="#FFFFFF" />
              </View>
              <Text style={local.heroBrandWordmark}>SERVICEVAULT</Text>
            </View>
            <ThemeToggle compact={false} />
          </View>

          <View style={local.mobileHeroCopyWrap}>
            <Text style={local.mobilePlatformLabel}>
              MULTI-SERVICE MAINTENANCE & DIAGNOSTIC PLATFORM
            </Text>
            <Text style={local.mobileTagline}>
              Smarter Diagnostics. Reliable Service. One Platform.
            </Text>
          </View>
        </View>

        <View style={local.mobileFormContainer}>
          {authCard}
          <Text style={local.mobileFooter}>
            SERVICEVAULT · HVAC · APPLIANCES · ELECTRICAL · INDUSTRIAL · IT
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createLocalStyles(colors: ThemeColors) {
  const webTransition =
    Platform.OS === "web"
      ? ({
          transitionProperty: "background-color, border-color, opacity",
          transitionDuration: "140ms",
          cursor: "pointer",
        } as any)
      : {};

  return {
    desktopRoot: {
      flex: 1,
      backgroundColor: "#0B0F14",
      position: "relative" as const,
    },
    heroBgImage: {
      position: "absolute" as const,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: "100%" as const,
      height: "100%" as const,
      ...(Platform.OS === "web" ? ({ objectPosition: "center 20%" } as any) : null),
    },
    heroOverlay: {
      position: "absolute" as const,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    desktopScroll: {
      flexGrow: 1,
      justifyContent: "space-between" as const,
      paddingHorizontal: 40,
      maxWidth: 1200,
      width: "100%" as const,
      alignSelf: "center" as const,
    },
    desktopTopBar: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      marginBottom: 24,
    },
    desktopBrandInline: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
    },
    logoBadgeSmall: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: "#F97316",
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    heroBrandWordmark: {
      color: "#F8FAFC",
      fontSize: 17,
      fontWeight: "900" as const,
      letterSpacing: 1.8,
    },
    desktopColumns: {
      flex: 1,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 48,
      paddingVertical: 16,
    },
    heroEditorial: {
      flex: 1,
      maxWidth: 520,
      gap: 18,
    },
    heroEyebrowPill: {
      alignSelf: "flex-start" as const,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: "rgba(15, 23, 42, 0.72)",
      borderWidth: 1,
      borderColor: "rgba(249, 115, 22, 0.42)",
    },
    heroEyebrowDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#F97316",
    },
    heroEyebrowText: {
      color: "#FDBA74",
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 1.1,
    },
    heroHeadline: {
      color: "#FFFFFF",
      fontSize: 40,
      fontWeight: "900" as const,
      lineHeight: 46,
      letterSpacing: -1,
    },
    heroSubcopy: {
      color: "#CBD5E1",
      fontSize: 15,
      lineHeight: 23,
      maxWidth: 470,
    },
    domainRow: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 8,
      marginTop: 4,
    },
    domainChip: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: "rgba(15, 23, 42, 0.72)",
      borderWidth: 1,
      borderColor: "rgba(148, 163, 184, 0.28)",
    },
    domainChipText: {
      color: "#E2E8F0",
      fontSize: 11,
      fontWeight: "700" as const,
      letterSpacing: 0.4,
    },
    desktopFormCol: {
      width: "100%" as const,
      maxWidth: 460,
    },
    card: {
      width: "100%" as const,
      alignSelf: "center" as const,
      padding: 22,
    },
    cardWide: {
      shadowColor: "#000000",
      shadowOpacity: 0.35,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
      elevation: 8,
    },
    cardMobile: {
      maxWidth: 500,
    },
    modeRow: {
      flexDirection: "row" as const,
      gap: 6,
      marginBottom: 18,
      padding: 4,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    modeTab: {
      flex: 1,
      minHeight: 38,
      borderRadius: 9,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: "transparent",
      ...webTransition,
    },
    modeTabHover: {
      backgroundColor: colors.bgElevated,
    },
    modeTabActive: {
      backgroundColor: colors.orangeSoft,
      borderColor: colors.orangeBorder,
    },
    modeText: {
      color: colors.muted,
      fontSize: 11,
      fontWeight: "800" as const,
      textAlign: "center" as const,
    },
    modeTextActive: {
      color: colors.orangeText,
    },
    eyebrow: {
      color: colors.orange,
      fontSize: 11,
      fontWeight: "800" as const,
      letterSpacing: 1.2,
    },
    title: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "900" as const,
      marginTop: 5,
      letterSpacing: -0.5,
    },
    copy: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 6,
      marginBottom: 18,
    },
    desktopFooter: {
      color: "#94A3B8",
      textAlign: "center" as const,
      fontSize: 10,
      letterSpacing: 1.1,
      marginTop: 16,
      fontWeight: "700" as const,
    },
    mobileRoot: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    mobileScroll: {
      flexGrow: 1,
    },
    mobileHeroBanner: {
      minHeight: 215,
      paddingHorizontal: 20,
      paddingBottom: 24,
      justifyContent: "space-between" as const,
      position: "relative" as const,
      overflow: "hidden" as const,
    },
    mobileHeroTopRow: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      zIndex: 2,
    },
    mobileHeroCopyWrap: {
      marginTop: 22,
      gap: 6,
      zIndex: 2,
    },
    mobilePlatformLabel: {
      color: "#FDBA74",
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 1.1,
    },
    mobileTagline: {
      color: "#FFFFFF",
      fontSize: 20,
      fontWeight: "900" as const,
      lineHeight: 26,
      letterSpacing: -0.4,
    },
    mobileFormContainer: {
      paddingHorizontal: 16,
      marginTop: -6,
    },
    mobileFooter: {
      color: colors.muted,
      textAlign: "center" as const,
      fontSize: 9,
      letterSpacing: 1,
      marginTop: 20,
      fontWeight: "700" as const,
    },
  };
}
