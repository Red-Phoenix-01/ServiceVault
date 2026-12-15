import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DARK_COLORS, type ThemeColors, useTheme, useThemedStyles } from "./theme";
import type { Role } from "./types";

export const C = DARK_COLORS;

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const { colors } = useTheme();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? colors.soft} />;
}

export function ThemeToggle({ compact = true }: { compact?: boolean }) {
  const { isDark, colors, toggleTheme } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  if (!compact) {
    return (
      <Pressable
        testID="theme-toggle-button"
        accessibilityRole="button"
        accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
        onPress={toggleTheme}
        style={({ pressed, hovered }: any) => [
          s.themePill,
          hovered && s.iconButtonHover,
          pressed && s.pressed,
        ]}
      >
        <Icon
          name={isDark ? "weather-sunny" : "weather-night"}
          size={16}
          color={colors.orange}
        />
        <Text style={s.themePillText}>{isDark ? "Light" : "Dark"}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      testID="theme-toggle-button"
      accessibilityRole="button"
      accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={toggleTheme}
      style={({ pressed, hovered }: any) => [
        s.iconButton,
        hovered && s.iconButtonHover,
        pressed && s.pressed,
      ]}
    >
      <Icon
        name={isDark ? "weather-sunny" : "weather-night"}
        size={19}
        color={colors.orange}
      />
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  secondary = false,
  danger = false,
  icon,
  disabled = false,
  small = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  icon?: IconName;
  disabled?: boolean;
  small?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  return (
    <Pressable
      testID={testID ?? `button-${label.toLowerCase().replace(/\s+/g, "-")}`}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed, hovered }: any) => [
        s.button,
        small && s.buttonSmall,
        secondary ? s.buttonSecondary : danger ? s.buttonDanger : s.buttonPrimary,
        hovered && !disabled && (secondary ? s.buttonSecondaryHover : danger ? s.buttonDangerHover : s.buttonPrimaryHover),
        pressed && !disabled && s.pressed,
        disabled && s.disabled,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} color={secondary ? colors.soft : "#FFFFFF"} />}
      <Text
        style={[
          s.buttonText,
          small && s.buttonTextSmall,
          secondary && s.buttonTextSecondary,
        ]}
      >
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
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  const content = (
    <>
      {icon && <Icon name={icon} size={15} color={active ? colors.orange : colors.muted} />}
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
      {removable && <Icon name="close" size={15} color={active ? colors.orange : colors.muted} />}
    </>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      style={({ pressed, hovered }: any) => [
        s.chip,
        active && s.chipActive,
        hovered && !active && s.chipHover,
        pressed && s.pressed,
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={[s.chip, active && s.chipActive]}>{content}</View>
  );
}

export function Card({
  children,
  accent = false,
  style,
}: {
  children: ReactNode;
  accent?: boolean;
  style?: any;
}) {
  const s = useThemedStyles(createSharedStyles);
  return <View style={[s.card, accent && s.cardAccent, style]}>{children}</View>;
}

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.sectionHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow && <Text style={s.eyebrow}>{eyebrow}</Text>}
        <Text style={s.sectionTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function KPIStatCard({
  label,
  value,
  subtitle,
  icon,
  tone = "default",
  onPress,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: IconName;
  tone?: "default" | "orange" | "green" | "yellow" | "red" | "blue";
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  const toneMap = {
    default: { color: colors.text, soft: colors.panel2, border: colors.border },
    orange: { color: colors.orange, soft: colors.orangeSoft, border: colors.orangeBorder },
    green: { color: colors.green, soft: colors.greenSoft, border: colors.greenBorder },
    yellow: { color: colors.yellow, soft: colors.yellowSoft, border: colors.yellowBorder },
    red: { color: colors.red, soft: colors.redSoft, border: colors.redBorder },
    blue: { color: colors.blue, soft: colors.blueSoft, border: colors.blueBorder },
  }[tone];

  const inner = (
    <View style={s.kpiCard}>
      <View
        style={[
          s.kpiAccentRail,
          { backgroundColor: tone === "default" ? colors.borderStrong : toneMap.color },
        ]}
      />
      <View style={s.kpiTopRow}>
        <Text style={s.kpiLabel} numberOfLines={2}>{label}</Text>
        <View style={[s.kpiIconWrap, { backgroundColor: toneMap.soft, borderColor: toneMap.border }]}>
          <Icon name={icon} size={15} color={tone === "default" ? colors.muted : toneMap.color} />
        </View>
      </View>
      <Text style={[s.kpiValue, { color: tone === "default" ? colors.text : toneMap.color }]}>{value}</Text>
      {subtitle ? <Text style={s.kpiSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ hovered, pressed }: any) => [
          s.kpiPressable,
          hovered && { borderColor: colors.orangeBorder },
          pressed && s.pressed,
        ]}
      >
        {inner}
      </Pressable>
    );
  }
  return <View style={s.kpiPressable}>{inner}</View>;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = "Search...",
  onSubmit,
}: {
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={[s.searchWrap, focused && s.inputWrapFocused]}>
      <Icon name="magnify" size={18} color={focused ? colors.orange : colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          s.searchInputInner,
          Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
        ]}
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText("")} hitSlop={8} accessibilityLabel="Clear search">
          <Icon name="close-circle" size={16} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function ProgressBar({
  label,
  value,
  max,
  color,
  rightText,
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
  rightText?: string;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;

  return (
    <View style={s.progressWrap}>
      <View style={s.progressHeader}>
        <Text style={s.progressLabel} numberOfLines={1}>{label}</Text>
        <Text style={s.progressRight}>{rightText ?? value}</Text>
      </View>
      <View style={s.progressTrack}>
        <View
          style={[
            s.progressFill,
            {
              width: `${pct}%`,
              backgroundColor: color ?? colors.orange,
            },
          ]}
        />
      </View>
    </View>
  );
}

const PIPELINE_STAGES = [
  { key: "OPEN", label: "OPEN" },
  { key: "ASSIGNED", label: "ASSIGNED" },
  { key: "IN_PROGRESS", label: "IN WORK" },
  { key: "PENDING_REVIEW", label: "REVIEW" },
  { key: "RESOLVED", label: "RESOLVED" },
] as const;

export function LifecyclePipeline({
  status,
  includeClosed = false,
}: {
  status: string;
  includeClosed?: boolean;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  const normalized = (status || "").toUpperCase();
  const stages = includeClosed
    ? [...PIPELINE_STAGES, { key: "CLOSED", label: "CLOSED" }]
    : PIPELINE_STAGES;

  const activeIdx = (() => {
    if (normalized === "CLOSED") return stages.length - 1;
    if (normalized === "RESOLVED") return 4;
    if (normalized === "PENDING_REVIEW") return 3;
    if (normalized === "IN_PROGRESS" || normalized === "WAITING_FOR_PARTS") return 2;
    if (normalized === "ASSIGNED") return 1;
    return 0;
  })();

  return (
    <View style={s.pipelineWrap}>
      <View style={s.pipelineTrackRow}>
        {stages.map((st, idx) => {
          const isDone = idx < activeIdx || (idx === activeIdx && (normalized === "RESOLVED" || normalized === "CLOSED"));
          const isCurrent = idx === activeIdx && !isDone;
          const nodeColor = isDone ? colors.green : isCurrent ? colors.orange : colors.borderStrong;

          return (
            <View key={st.key} style={s.pipelineStep}>
              <View style={s.pipelineNodeRow}>
                {idx > 0 && (
                  <View
                    style={[
                      s.pipelineConnector,
                      { backgroundColor: idx <= activeIdx ? (isDone ? colors.green : colors.orange) : colors.border },
                    ]}
                  />
                )}
                <View
                  style={[
                    s.pipelineNode,
                    {
                      borderColor: nodeColor,
                      backgroundColor: isDone ? colors.green : isCurrent ? colors.orangeSoft : colors.panel,
                    },
                  ]}
                >
                  {isDone ? (
                    <Icon name="check" size={9} color="#FFFFFF" />
                  ) : (
                    <View
                      style={[
                        s.pipelineNodeDot,
                        { backgroundColor: isCurrent ? colors.orange : colors.subtle },
                      ]}
                    />
                  )}
                </View>
                {idx < stages.length - 1 && (
                  <View
                    style={[
                      s.pipelineConnector,
                      { backgroundColor: idx < activeIdx ? colors.green : colors.border },
                    ]}
                  />
                )}
              </View>
              <Text
                style={[
                  s.pipelineLabel,
                  isCurrent && { color: colors.orangeText },
                  isDone && { color: colors.greenText },
                ]}
                numberOfLines={1}
              >
                {isCurrent && normalized === "WAITING_FOR_PARTS" ? "PARTS" : st.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function InlineConfirm({
  message,
  confirmLabel = "Confirm",
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.confirmBox}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
        <Icon name="alert-circle-outline" size={18} color={danger ? colors.red : colors.yellow} />
        <Text style={s.confirmText}>{message}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button label="Cancel" secondary small onPress={onCancel} disabled={busy} />
        <Button label={confirmLabel} danger={danger} small onPress={onConfirm} disabled={busy} />
      </View>
    </View>
  );
}

export function Metric({
  value,
  label,
  color,
}: {
  value: string | number;
  label: string;
  color?: string;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.metric}>
      <Text style={[s.metricValue, { color: color ?? colors.text }]}>{value}</Text>
      <Text style={s.metricLabel}>{label}</Text>
    </View>
  );
}

export function Status({
  label,
  color,
}: {
  label: string;
  color?: string;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const dotColor = color ?? colors.green;
  const pillColors = statusPillPalette(dotColor, colors);

  return (
    <View style={[s.status, { backgroundColor: pillColors.bg, borderColor: pillColors.border }]}>
      <View style={[s.statusDot, { backgroundColor: dotColor }]} />
      <Text style={[s.statusText, { color: pillColors.text }]}>{label}</Text>
    </View>
  );
}

function statusPillPalette(color: string, colors: ThemeColors) {
  if (color === colors.green || color === DARK_COLORS.green) {
    return { bg: colors.greenSoft, border: colors.greenBorder, text: colors.greenText };
  }
  if (color === colors.yellow || color === DARK_COLORS.yellow) {
    return { bg: colors.yellowSoft, border: colors.yellowBorder, text: colors.yellowText };
  }
  if (color === colors.orange || color === DARK_COLORS.orange) {
    return { bg: colors.orangeSoft, border: colors.orangeBorder, text: colors.orangeText };
  }
  if (color === colors.red || color === DARK_COLORS.red) {
    return { bg: colors.redSoft, border: colors.redBorder, text: colors.redText };
  }
  return { bg: colors.blueSoft, border: colors.blueBorder, text: colors.blueText };
}

export function statusColor(status: string, colors: ThemeColors = DARK_COLORS): string {
  switch ((status || "").toUpperCase()) {
    case "RESOLVED":
    case "CLOSED":
    case "VERIFIED":
    case "PUBLISHED":
    case "FULL_STRUCTURED":
      return colors.green;
    case "PENDING_REVIEW":
    case "WAITING_FOR_PARTS":
    case "PENDING":
    case "GUIDED_AI_ASSISTED":
      return colors.yellow;
    case "OPEN":
    case "ASSIGNED":
    case "IN_PROGRESS":
      return colors.orange;
    case "REJECTED":
    case "UNRELIABLE":
    case "CRITICAL":
    case "HIGH":
      return colors.red;
    default:
      return colors.blue;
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
  testID,
  helperText,
  errorText,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words";
  testID?: string;
  helperText?: string;
  errorText?: string;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isPasswordField = Boolean(secureTextEntry);
  const effectiveSecure = isPasswordField && !revealed;

  return (
    <View style={s.field}>
      {label ? <Text style={s.fieldLabel}>{label}</Text> : null}
      <View
        style={[
          s.inputWrap,
          multiline && s.inputWrapMultiline,
          focused && s.inputWrapFocused,
          Boolean(errorText) && s.inputWrapError,
        ]}
      >
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          multiline={multiline}
          secureTextEntry={effectiveSecure}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? (isPasswordField ? "none" : "sentences")}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            s.inputInner,
            multiline && s.textAreaInner,
            Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
          ]}
        />
        {isPasswordField && !multiline && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
            onPress={() => setRevealed((prev) => !prev)}
            style={({ pressed }) => [s.eyeButton, pressed && s.pressed]}
            hitSlop={8}
          >
            <Icon
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={19}
              color={focused ? colors.orange : colors.muted}
            />
          </Pressable>
        )}
      </View>
      {errorText ? (
        <Text style={s.fieldError}>{errorText}</Text>
      ) : helperText ? (
        <Text style={s.fieldHelper}>{helperText}</Text>
      ) : null}
    </View>
  );
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);

  const checks = [
    { key: "len", label: "8+ chars", met: password.length >= 8 },
    { key: "upper", label: "Uppercase", met: /[A-Z]/.test(password) },
    { key: "lower", label: "Lowercase", met: /[a-z]/.test(password) },
    { key: "num", label: "Number", met: /[0-9]/.test(password) },
    { key: "spec", label: "Special char", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const metCount = checks.filter((c) => c.met).length;

  let level: 0 | 1 | 2 | 3 | 4 = 0;
  let strengthLabel = "Enter password";
  let barColor = colors.border;

  if (password.length > 0) {
    if (password.length < 8 || metCount <= 2) {
      level = 1;
      strengthLabel = "Weak";
      barColor = colors.red;
    } else if (metCount === 3) {
      level = 2;
      strengthLabel = "Fair";
      barColor = colors.orange;
    } else if (metCount === 4) {
      level = 3;
      strengthLabel = "Good";
      barColor = colors.yellow;
    } else {
      level = 4;
      strengthLabel = "Strong";
      barColor = colors.green;
    }
  }

  const isStrong = level === 4;

  return (
    <View style={s.pwWrap} accessibilityLiveRegion="polite">
      <View style={s.pwHeader}>
        <Text style={s.pwTitle}>PASSWORD STRENGTH</Text>
        <Text
          style={[
            s.pwLabel,
            { color: level === 0 ? colors.muted : barColor },
          ]}
        >
          {strengthLabel}
        </Text>
      </View>

      <View style={s.pwBars}>
        {[1, 2, 3, 4].map((step) => {
          const active = level >= step;
          return (
            <View
              key={step}
              style={[
                s.pwBar,
                {
                  backgroundColor: active ? barColor : colors.border,
                },
                active && isStrong
                  ? {
                      shadowColor: colors.green,
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.55,
                      shadowRadius: 6,
                      elevation: 3,
                      ...(Platform.OS === "web"
                        ? ({ boxShadow: `0 0 8px ${colors.green}88` } as any)
                        : null),
                    }
                  : null,
              ]}
            />
          );
        })}
      </View>

      <View style={s.pwChecks}>
        {checks.map((chk) => (
          <View key={chk.key} style={s.pwCheckItem}>
            <Icon
              name={chk.met ? "check-circle" : "circle-outline"}
              size={13}
              color={chk.met ? colors.green : colors.subtle}
            />
            <Text style={[s.pwCheckText, chk.met && s.pwCheckTextMet]}>
              {chk.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.errorBanner} accessibilityRole="alert">
      <Icon name="alert-circle-outline" color={colors.red} size={18} />
      <Text style={s.errorText}>{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.successBanner}>
      <Icon name="check-circle-outline" color={colors.green} size={18} />
      <Text style={s.successBannerText}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  copy,
  action,
}: {
  icon: IconName;
  title: string;
  copy: string;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.empty}>
      <View style={s.emptyIconCircle}>
        <Icon name={icon} color={colors.muted} size={26} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyCopy}>{copy}</Text>
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.loading}>
      <ActivityIndicator color={colors.orange} size="large" />
      <Text style={s.loadingText}>{label}</Text>
    </View>
  );
}

export function BackTitle({
  title,
  copy,
  onBack,
}: {
  title: string;
  copy?: string;
  onBack: () => void;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  return (
    <View style={s.backTitle}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={({ pressed, hovered }: any) => [
          s.backButton,
          hovered && s.iconButtonHover,
          pressed && s.pressed,
        ]}
      >
        <Icon name="arrow-left" color={colors.soft} size={20} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={s.pageTitle}>{title}</Text>
        {copy ? <Text style={s.pageCopy}>{copy}</Text> : null}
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
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const { width } = useWindowDimensions();

  const roleLabel =
    user?.role === "senior"
      ? "SENIOR TECH"
      : user?.role === "customer"
        ? "CUSTOMER"
        : user?.role?.toUpperCase();

  return (
    <View style={s.header}>
      <View style={s.headerBrandWrap}>
        <View style={s.headerBrandMark}>
          <Icon name="shield-lock" size={18} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.brand} numberOfLines={1}>
            {title.toUpperCase()}
          </Text>
          {width >= 430 && (
            <Text style={s.headerSub} numberOfLines={1}>
              MULTI-SERVICE MAINTENANCE PLATFORM
            </Text>
          )}
        </View>
      </View>

      <View style={s.headerActions}>
        {width >= 520 && (
          <View accessibilityRole="text" style={s.rolePill}>
            <Icon
              name={user?.role === "customer" ? "account-outline" : "account-hard-hat"}
              size={14}
              color={colors.orange}
            />
            <Text style={s.roleText}>{roleLabel}</Text>
          </View>
        )}

        <ThemeToggle compact />

        {onOpenAssistant && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="AI Assistant"
            onPress={onOpenAssistant}
            style={({ pressed, hovered }: any) => [
              s.iconButton,
              hovered && s.iconButtonHover,
              pressed && s.pressed,
            ]}
          >
            <Icon name="robot-outline" size={19} color={colors.orange} />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={onOpenNotifications}
          style={({ pressed, hovered }: any) => [
            s.iconButton,
            hovered && s.iconButtonHover,
            pressed && s.pressed,
          ]}
        >
          <Icon
            name="bell-outline"
            size={19}
            color={unreadCount > 0 ? colors.orange : colors.muted}
          />
          {unreadCount > 0 && (
            <View style={s.headerBadge}>
              <Text style={s.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          )}
        </Pressable>

        <Pressable
          testID="logout-button"
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={onLogout}
          style={({ pressed, hovered }: any) => [
            s.iconButton,
            hovered && s.iconButtonHover,
            pressed && s.pressed,
          ]}
        >
          <Icon name="logout-variant" size={19} color={colors.muted} />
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
  const { colors } = useTheme();
  const s = useThemedStyles(createSharedStyles);
  const insets = useSafeAreaInsets();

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
    <View style={[s.bottomBarWrap, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <View style={s.bottomBar}>
        {tabs.map((tab) => {
          const isActive = active === tab.key;
          return (
            <Pressable
              key={tab.key}
              testID={`tab-${tab.key}`}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              onPress={() => onChange(tab.key)}
              style={({ pressed, hovered }: any) => [
                s.tab,
                isActive && s.tabActive,
                hovered && !isActive && s.tabHover,
                pressed && s.pressed,
              ]}
            >
              <View>
                <Icon
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.orange : colors.muted}
                />
                {tab.key === "review" && reviewCount > 0 && (
                  <View style={s.badge}>
                    <Text style={s.badgeText}>{reviewCount}</Text>
                  </View>
                )}
              </View>
              <Text style={[s.tabLabel, isActive && s.tabLabelActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function createSharedStyles(colors: ThemeColors) {
  const webTransition =
    Platform.OS === "web"
      ? ({
          transitionProperty: "background-color, border-color, opacity, transform",
          transitionDuration: "140ms",
          cursor: "pointer",
        } as any)
      : {};

  return {
    root: { flex: 1, backgroundColor: colors.bg },
    button: {
      minHeight: 48,
      borderRadius: 12,
      paddingHorizontal: 18,
      flexDirection: "row" as const,
      gap: 8,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      ...webTransition,
    },
    buttonSmall: { minHeight: 38, paddingHorizontal: 13, borderRadius: 10 },
    buttonPrimary: {
      backgroundColor: colors.orange,
      ...(colors.isDark
        ? {}
        : {
            shadowColor: colors.orange,
            shadowOpacity: 0.2,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 2 },
            elevation: 2,
          }),
    },
    buttonPrimaryHover: { backgroundColor: colors.orangeHover },
    buttonSecondary: {
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonSecondaryHover: {
      backgroundColor: colors.bgElevated,
      borderColor: colors.borderStrong,
    },
    buttonDanger: { backgroundColor: colors.red },
    buttonDangerHover: { opacity: 0.9 },
    buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" as const, letterSpacing: 0.1 },
    buttonTextSmall: { fontSize: 13 },
    buttonTextSecondary: { color: colors.soft },
    pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
    disabled: { opacity: 0.45 },
    card: {
      backgroundColor: colors.panel,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      ...(colors.isDark
        ? {}
        : {
            shadowColor: colors.shadowColor,
            shadowOpacity: 0.05,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 2 },
            elevation: 2,
          }),
    },
    cardAccent: {
      backgroundColor: colors.isDark ? "rgba(249,115,22,0.08)" : "rgba(249,115,22,0.05)",
      borderColor: colors.orangeBorder,
    },
    chip: {
      minHeight: 36,
      borderRadius: 18,
      paddingHorizontal: 13,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      ...webTransition,
    },
    chipHover: {
      borderColor: colors.borderStrong,
      backgroundColor: colors.bgElevated,
    },
    chipActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
    chipText: { color: colors.soft, fontSize: 12, fontWeight: "700" as const },
    chipTextActive: { color: colors.orangeText },
    sectionHeader: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "flex-end" as const,
      marginBottom: 10,
      gap: 12,
    },
    eyebrow: {
      color: colors.orange,
      fontSize: 11,
      fontWeight: "800" as const,
      letterSpacing: 1.2,
      marginBottom: 3,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800" as const,
      letterSpacing: -0.4,
    },
    metric: {
      flex: 1,
      minWidth: 112,
      backgroundColor: colors.panel2,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      paddingVertical: 12,
      paddingHorizontal: 13,
    },
    metricValue: { fontSize: 24, fontWeight: "900" as const, letterSpacing: -0.7 },
    metricLabel: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 16, fontWeight: "500" as const },
    metricsRow: { flexDirection: "row" as const, gap: 10, flexWrap: "wrap" as const },
    status: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.4 },
    field: { gap: 6, marginBottom: 14 },
    fieldLabel: {
      color: colors.soft,
      fontSize: 11,
      fontWeight: "800" as const,
      letterSpacing: 0.6,
    },
    inputWrap: {
      minHeight: 46,
      backgroundColor: colors.panel2,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 14,
      ...(Platform.OS === "web"
        ? ({ transitionProperty: "border-color, background-color", transitionDuration: "140ms" } as any)
        : null),
    },
    inputWrapMultiline: { alignItems: "flex-start" as const, paddingVertical: 10 },
    inputWrapFocused: {
      borderColor: colors.orange,
      backgroundColor: colors.isDark ? "#252F3B" : "#FFFFFF",
    },
    inputWrapError: { borderColor: colors.red },
    inputInner: {
      flex: 1,
      minHeight: 44,
      color: colors.text,
      fontSize: 14,
      paddingVertical: 8,
    },
    textAreaInner: { minHeight: 92, paddingTop: 2, textAlignVertical: "top" as const },
    eyeButton: {
      padding: 6,
      marginLeft: 6,
      borderRadius: 8,
      justifyContent: "center" as const,
      alignItems: "center" as const,
    },
    fieldHelper: { color: colors.muted, fontSize: 11, lineHeight: 16 },
    fieldError: { color: colors.redText, fontSize: 11, lineHeight: 16, fontWeight: "600" as const },
    pwWrap: {
      backgroundColor: colors.panel2,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: 12,
      marginTop: -4,
      marginBottom: 14,
      gap: 9,
    },
    pwHeader: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
    },
    pwTitle: { color: colors.muted, fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.9 },
    pwLabel: { fontSize: 11, fontWeight: "800" as const, letterSpacing: 0.3 },
    pwBars: { flexDirection: "row" as const, gap: 6 },
    pwBar: {
      flex: 1,
      height: 5,
      borderRadius: 999,
      ...(Platform.OS === "web"
        ? ({ transitionProperty: "background-color, box-shadow", transitionDuration: "180ms" } as any)
        : null),
    },
    pwChecks: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 8,
      rowGap: 6,
    },
    pwCheckItem: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 4,
    },
    pwCheckText: { color: colors.muted, fontSize: 11, fontWeight: "600" as const },
    pwCheckTextMet: { color: colors.greenText },
    header: {
      minHeight: 62,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      marginBottom: 18,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      gap: 10,
    },
    headerBrandWrap: {
      flex: 1,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      minWidth: 0,
    },
    headerBrandMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.orange,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    brand: { color: colors.text, fontSize: 16, fontWeight: "900" as const, letterSpacing: 1.2 },
    headerSub: { color: colors.muted, fontSize: 9, fontWeight: "700" as const, letterSpacing: 1, marginTop: 2 },
    headerActions: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
    rolePill: {
      minHeight: 36,
      paddingHorizontal: 10,
      borderRadius: 18,
      backgroundColor: colors.orangeSoft,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 5,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
    },
    roleText: { color: colors.orangeText, fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.4 },
    themePill: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 18,
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      ...webTransition,
    },
    themePillText: { color: colors.text, fontSize: 12, fontWeight: "700" as const },
    iconButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.panel,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      borderWidth: 1,
      borderColor: colors.border,
      ...webTransition,
    },
    iconButtonHover: {
      borderColor: colors.orangeBorder,
      backgroundColor: colors.panel2,
    },
    headerBadge: {
      position: "absolute" as const,
      right: -2,
      top: -2,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.red,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      paddingHorizontal: 3,
    },
    bottomBarWrap: {
      zIndex: 20,
      width: "100%" as const,
      backgroundColor: colors.bottomBarBg,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 8,
      paddingTop: 6,
      alignItems: "center" as const,
      shadowColor: colors.shadowColor,
      shadowOpacity: colors.isDark ? 0.25 : 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: -2 },
    },
    bottomBar: {
      width: "100%" as const,
      maxWidth: 780,
      minHeight: 58,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 4,
    },
    tab: {
      flex: 1,
      minHeight: 54,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      borderRadius: 13,
      gap: 3,
      ...webTransition,
    },
    tabActive: { backgroundColor: colors.orangeSoft },
    tabHover: { backgroundColor: colors.panel2 },
    tabLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" as const },
    tabLabelActive: { color: colors.orange, fontWeight: "800" as const },
    badge: {
      position: "absolute" as const,
      right: -8,
      top: -6,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.red,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      paddingHorizontal: 3,
    },
    badgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" as const },
    errorBanner: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      padding: 12,
      borderRadius: 11,
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: colors.redBorder,
      marginBottom: 14,
    },
    errorText: { color: colors.redText, fontSize: 12, lineHeight: 17, flex: 1, fontWeight: "600" as const },
    successBanner: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      padding: 12,
      borderRadius: 11,
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      marginBottom: 14,
    },
    successBannerText: { color: colors.greenText, fontSize: 12, lineHeight: 17, flex: 1, fontWeight: "600" as const },
    empty: { alignItems: "center" as const, paddingVertical: 28, paddingHorizontal: 12 },
    emptyIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "800" as const, marginTop: 12 },
    emptyCopy: { color: colors.muted, fontSize: 13, textAlign: "center" as const, lineHeight: 19, marginTop: 5, maxWidth: 320 },
    loading: { alignItems: "center" as const, paddingVertical: 40, gap: 12 },
    loadingText: { color: colors.muted, fontSize: 13, fontWeight: "700" as const },
    backTitle: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, marginBottom: 16 },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      ...webTransition,
    },
    pageTitle: { color: colors.text, fontSize: 22, fontWeight: "900" as const, letterSpacing: -0.5 },
    pageCopy: { color: colors.muted, fontSize: 13, marginTop: 2 },
    rowGap: { gap: 14 },
    chipWrap: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 },
    formEyebrow: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 1.1,
      marginBottom: 10,
    },
    trustNote: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center" as const,
      marginTop: 10,
      marginBottom: 6,
    },
    notice: {
      flexDirection: "row" as const,
      gap: 10,
      alignItems: "center" as const,
      padding: 13,
      borderRadius: 12,
      backgroundColor: colors.blueSoft,
      borderWidth: 1,
      borderColor: colors.blueBorder,
    },
    noticeText: { color: colors.blueText, fontSize: 12, lineHeight: 17, flex: 1 },
    warnNotice: {
      flexDirection: "row" as const,
      gap: 10,
      alignItems: "center" as const,
      padding: 13,
      borderRadius: 12,
      backgroundColor: colors.yellowSoft,
      borderWidth: 1,
      borderColor: colors.yellowBorder,
    },
    warnNoticeText: { color: colors.yellowText, fontSize: 12, lineHeight: 17, flex: 1 },
    kpiPressable: {
      flex: 1,
      minWidth: 148,
      backgroundColor: colors.panel,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 15,
      paddingTop: 14,
      paddingBottom: 14,
      overflow: "hidden" as const,
      ...(colors.isDark
        ? {}
        : {
            shadowColor: colors.shadowColor,
            shadowOpacity: 0.04,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
            elevation: 2,
          }),
      ...webTransition,
    },
    kpiCard: { gap: 7 },
    kpiAccentRail: {
      position: "absolute" as const,
      top: -14,
      left: -15,
      right: -15,
      height: 3,
      opacity: 0.9,
    },
    kpiTopRow: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "flex-start" as const, gap: 8 },
    kpiLabel: { color: colors.muted, fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.7, textTransform: "uppercase" as const, flex: 1, lineHeight: 14 },
    kpiIconWrap: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, alignItems: "center" as const, justifyContent: "center" as const },
    kpiValue: { fontSize: 28, fontWeight: "900" as const, letterSpacing: -0.8, fontVariant: ["tabular-nums"] as any },
    kpiSubtitle: { color: colors.muted, fontSize: 11, lineHeight: 15, fontWeight: "500" as const },
    pipelineWrap: { marginTop: 12 },
    pipelineTrackRow: { flexDirection: "row" as const, alignItems: "flex-start" as const },
    pipelineStep: { flex: 1, alignItems: "center" as const, gap: 5 },
    pipelineNodeRow: { flexDirection: "row" as const, alignItems: "center" as const, width: "100%" as const, justifyContent: "center" as const },
    pipelineConnector: { flex: 1, height: 2 },
    pipelineNode: {
      width: 16,
      height: 16,
      borderRadius: 8,
      borderWidth: 1.5,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    pipelineNodeDot: { width: 6, height: 6, borderRadius: 3 },
    pipelineLabel: { color: colors.subtle, fontSize: 9, fontWeight: "800" as const, letterSpacing: 0.3, textAlign: "center" as const },
    searchWrap: {
      minHeight: 42,
      backgroundColor: colors.panel2,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 12,
      gap: 8,
      ...webTransition,
    },
    searchInputInner: {
      flex: 1,
      minHeight: 40,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 6,
    },
    progressWrap: { gap: 5 },
    progressHeader: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const, gap: 8 },
    progressLabel: { color: colors.soft, fontSize: 12, fontWeight: "700" as const, flex: 1 },
    progressRight: { color: colors.muted, fontSize: 12, fontWeight: "700" as const },
    progressTrack: { height: 7, borderRadius: 999, backgroundColor: colors.panel2, overflow: "hidden" as const, borderWidth: 1, borderColor: colors.borderSubtle },
    progressFill: { height: "100%" as const, borderRadius: 999 },
    confirmBox: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.redSoft,
      borderWidth: 1,
      borderColor: colors.redBorder,
    },
    confirmText: { color: colors.redText, fontSize: 12, fontWeight: "700" as const, flex: 1 },
  };
}

export function useSharedStyles() {
  return useThemedStyles(createSharedStyles);
}

export const styles: Record<string, any> = StyleSheet.create(createSharedStyles(DARK_COLORS));
