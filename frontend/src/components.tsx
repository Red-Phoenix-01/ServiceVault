import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Role } from "./types";

export const C = {
  bg: "#121619",
  panel: "#1E242B",
  panel2: "#2A323D",
  text: "#F1F5F9",
  muted: "#94A3B8",
  soft: "#CBD5E1",
  border: "#2D3748",
  orange: "#F97316",
  orangeSoft: "rgba(249,115,22,0.14)",
  green: "#10B981",
  yellow: "#F59E0B",
  red: "#EF4444",
  blue: "#0EA5E9",
};

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export function Icon({ name, size = 20, color = C.soft }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

export function Button({
  label,
  onPress,
  secondary = false,
  danger = false,
  icon,
  disabled = false,
  small = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  icon?: IconName;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      testID={`button-${label.toLowerCase().replace(/\s+/g, "-")}`}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        secondary ? styles.buttonSecondary : danger ? styles.buttonDanger : styles.buttonPrimary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} color={secondary ? C.soft : "#fff"} />}
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, secondary && styles.buttonTextSecondary]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active = false,
  onPress,
  removable = false,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  removable?: boolean;
  icon?: IconName;
}) {
  const content = (
    <>
      {icon && <Icon name={icon} size={15} color={active ? C.orange : C.muted} />}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
      {removable && <Icon name="close" size={15} color={active ? C.orange : C.muted} />}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : (
    <View style={[styles.chip, active && styles.chipActive]}>{content}</View>
  );
}

export function Card({ children, accent = false, style }: { children: ReactNode; accent?: boolean; style?: any }) {
  return <View style={[styles.card, accent && styles.cardAccent, style]}>{children}</View>;
}

export function SectionTitle({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function Metric({ value, label, color = C.text }: { value: string | number; label: string; color?: string }) {
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export function Status({ label, color = C.green }: { label: string; color?: string }) {
  return (
    <View style={styles.status}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={styles.statusText}>{label}</Text>
    </View>
  );
}

export function statusColor(status: string): string {
  switch ((status || "").toUpperCase()) {
    case "RESOLVED":
    case "CLOSED":
    case "VERIFIED":
    case "PUBLISHED":
    case "FULL_STRUCTURED":
      return C.green;
    case "PENDING_REVIEW":
    case "WAITING_FOR_PARTS":
    case "PENDING":
    case "GUIDED_AI_ASSISTED":
      return C.yellow;
    case "OPEN":
    case "ASSIGNED":
    case "IN_PROGRESS":
      return C.orange;
    case "REJECTED":
    case "UNRELIABLE":
    case "CRITICAL":
    case "HIGH":
      return C.red;
    default:
      return C.blue;
  }
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  secureTextEntry = false,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words";
}) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#64748B"
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize ?? (secureTextEntry ? "none" : "sentences")}
        style={[styles.input, multiline && styles.textArea]}
      />
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <Icon name="alert-circle-outline" color={C.red} size={18} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <View style={styles.successBanner}>
      <Icon name="check-circle-outline" color={C.green} size={18} />
      <Text style={styles.successBannerText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, copy, action }: { icon: IconName; title: string; copy: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} color={C.muted} size={32} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={C.orange} size="large" />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function BackTitle({ title, copy, onBack }: { title: string; copy?: string; onBack: () => void }) {
  return (
    <View style={styles.backTitle}>
      <Pressable onPress={onBack} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
        <Icon name="arrow-left" color={C.soft} size={20} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {copy ? <Text style={styles.pageCopy}>{copy}</Text> : null}
      </View>
    </View>
  );
}

export function Header({
  user,
  onLogout,
  onOpenNotifications,
  onOpenAssistant,
  unreadCount = 0,
  title = "ServiceVault",
}: {
  user: any;
  onLogout: () => void;
  onOpenNotifications: () => void;
  onOpenAssistant?: () => void;
  unreadCount?: number;
  title?: string;
}) {
  const roleLabel =
    user?.role === "senior"
      ? "SENIOR TECH"
      : user?.role === "customer"
        ? "CUSTOMER"
        : user?.role?.toUpperCase();

  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.brand}>{title.toUpperCase()}</Text>
        <Text style={styles.headerSub}>MULTI-SERVICE MAINTENANCE PLATFORM</Text>
      </View>
      <View style={styles.headerActions}>
        <View accessibilityRole="text" style={styles.rolePill}>
          <Icon
            name={user?.role === "customer" ? "account-outline" : "account-hard-hat"}
            size={15}
            color={C.orange}
          />
          <Text style={styles.roleText}>{roleLabel}</Text>
        </View>
        {onOpenAssistant && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="AI Assistant"
            onPress={onOpenAssistant}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Icon name="robot-outline" size={19} color={C.orange} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={onOpenNotifications}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Icon name="bell-outline" size={19} color={unreadCount > 0 ? C.orange : C.muted} />
          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={onLogout}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Icon name="logout-variant" size={19} color={C.muted} />
        </Pressable>
      </View>
    </View>
  );
}

export function BottomBar({
  active,
  onChange,
  reviewCount = 0,
  role,
}: {
  active: string;
  onChange: (key: string) => void;
  reviewCount?: number;
  role: Role;
}) {
  const tabsByRole: Record<Role, { key: string; label: string; icon: IconName }[]> = {
    customer: [
      { key: "dashboard", label: "Home", icon: "view-dashboard-outline" },
      { key: "equipment", label: "Equipment", icon: "devices" },
      { key: "cases", label: "Requests", icon: "clipboard-text-outline" },
      { key: "assistant", label: "AI Help", icon: "robot-outline" },
      { key: "knowledge", label: "Knowledge", icon: "book-open-variant" },
    ],
    technician: [
      { key: "dashboard", label: "Home", icon: "view-dashboard-outline" },
      { key: "cases", label: "Cases", icon: "clipboard-text-outline" },
      { key: "diagnose", label: "Diagnose", icon: "stethoscope" },
      { key: "assistant", label: "AI Help", icon: "robot-outline" },
      { key: "knowledge", label: "Knowledge", icon: "book-open-variant" },
    ],
    senior: [
      { key: "dashboard", label: "Home", icon: "view-dashboard-outline" },
      { key: "cases", label: "Cases", icon: "clipboard-text-outline" },
      { key: "review", label: "Review", icon: "shield-check-outline" },
      { key: "diagnose", label: "Diagnose", icon: "stethoscope" },
      { key: "knowledge", label: "Knowledge", icon: "book-open-variant" },
    ],
    manager: [
      { key: "dashboard", label: "Overview", icon: "chart-box-outline" },
      { key: "cases", label: "Cases", icon: "clipboard-text-outline" },
      { key: "review", label: "Review", icon: "shield-check-outline" },
      { key: "knowledge", label: "Knowledge", icon: "book-open-variant" },
      { key: "admin", label: "Admin", icon: "account-cog-outline" },
    ],
  };

  const tabs = tabsByRole[role] || tabsByRole.customer;

  return (
    <View style={styles.bottomBar}>
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          testID={`tab-${tab.key}`}
          accessibilityRole="button"
          accessibilityLabel={tab.label}
          onPress={() => onChange(tab.key)}
          style={({ pressed }) => [styles.tab, active === tab.key && styles.tabActive, pressed && styles.pressed]}
        >
          <View>
            <Icon name={tab.icon} size={21} color={active === tab.key ? C.orange : C.muted} />
            {tab.key === "review" && reviewCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{reviewCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.tabLabel, active === tab.key && styles.tabLabelActive]}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const styles: Record<string, any> = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  button: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 18,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: 12, borderRadius: 10 },
  buttonPrimary: { backgroundColor: C.orange },
  buttonSecondary: { backgroundColor: C.panel2, borderWidth: 1, borderColor: C.border },
  buttonDanger: { backgroundColor: C.red },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  buttonTextSmall: { fontSize: 13 },
  buttonTextSecondary: { color: C.soft },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  card: { backgroundColor: C.panel, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 },
  cardAccent: { backgroundColor: C.orangeSoft, borderColor: "rgba(249,115,22,0.55)" },
  chip: {
    minHeight: 36,
    borderRadius: 18,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipActive: { backgroundColor: C.orangeSoft, borderColor: C.orange },
  chipText: { color: C.soft, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#FED7AA" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 12 },
  eyebrow: { color: C.orange, fontSize: 11, fontWeight: "900", letterSpacing: 1.2, marginBottom: 4 },
  sectionTitle: { color: C.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.4 },
  metric: { flex: 1, minWidth: 82 },
  metricValue: { fontSize: 24, fontWeight: "900", letterSpacing: -0.8 },
  metricLabel: { color: C.muted, fontSize: 12, marginTop: 4, lineHeight: 16 },
  metricsRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: C.soft, fontSize: 11, fontWeight: "800" },
  field: { gap: 6, marginBottom: 14 },
  fieldLabel: { color: C.soft, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  input: {
    minHeight: 46,
    backgroundColor: C.panel2,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  textArea: { minHeight: 108, paddingTop: 12, textAlignVertical: "top" },
  header: { minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, gap: 8 },
  brand: { color: C.text, fontSize: 17, fontWeight: "900", letterSpacing: 1.2 },
  headerSub: { color: C.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1, marginTop: 3 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  rolePill: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: C.orangeSoft,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.35)",
  },
  roleText: { color: "#FED7AA", fontSize: 10, fontWeight: "900" },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.panel,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  headerBadge: {
    position: "absolute",
    right: -2,
    top: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  bottomBar: {
    zIndex: 20,
    elevation: 8,
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 10,
    minHeight: 68,
    borderRadius: 18,
    backgroundColor: "#1A2026",
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  tab: { flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", borderRadius: 14, gap: 3 },
  tabActive: { backgroundColor: C.orangeSoft },
  tabLabel: { color: C.muted, fontSize: 10, fontWeight: "800" },
  tabLabelActive: { color: C.orange },
  badge: {
    position: "absolute",
    right: -8,
    top: -6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "900" },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(239,68,68,0.12)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.3)",
    marginBottom: 14,
  },
  errorText: { color: "#FCA5A5", fontSize: 12, lineHeight: 17, flex: 1 },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(16,185,129,0.12)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.3)",
    marginBottom: 14,
  },
  successBannerText: { color: "#6EE7B7", fontSize: 12, lineHeight: 17, flex: 1 },
  empty: { alignItems: "center", paddingVertical: 30 },
  emptyTitle: { color: C.text, fontSize: 16, fontWeight: "900", marginTop: 10 },
  emptyCopy: { color: C.muted, fontSize: 13, textAlign: "center", lineHeight: 19, marginTop: 5, maxWidth: 290 },
  loading: { alignItems: "center", paddingVertical: 40, gap: 12 },
  loadingText: { color: C.muted, fontSize: 13, fontWeight: "700" },
  backTitle: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: { color: C.text, fontSize: 23, fontWeight: "900", letterSpacing: -0.6 },
  pageCopy: { color: C.muted, fontSize: 13, marginTop: 3 },
  rowGap: { gap: 12 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  formEyebrow: { color: C.muted, fontSize: 10, fontWeight: "900", letterSpacing: 1.1, marginBottom: 10 },
  trustNote: { color: C.muted, fontSize: 11, lineHeight: 17, textAlign: "center", marginTop: 10, marginBottom: 6 },
  notice: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 13,
    borderRadius: 12,
    backgroundColor: "rgba(14,165,233,0.1)",
    borderWidth: 1,
    borderColor: "rgba(14,165,233,0.25)",
  },
  noticeText: { color: "#BAE6FD", fontSize: 12, lineHeight: 17, flex: 1 },
  warnNotice: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 13,
    borderRadius: 12,
    backgroundColor: "rgba(245,158,11,0.12)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.35)",
  },
  warnNoticeText: { color: "#FDE68A", fontSize: 12, lineHeight: 17, flex: 1 },
});
