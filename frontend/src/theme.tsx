import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet } from "react-native";
import { storage } from "@/src/utils/storage";

export type ThemeMode = "dark" | "light";

export const THEME_STORAGE_KEY = "servicevault_theme";

export type ThemeColors = {
  mode: ThemeMode;
  isDark: boolean;
  bg: string;
  bgElevated: string;
  panel: string;
  panel2: string;
  bottomBarBg: string;
  sidebarBg: string;
  topBarBg: string;
  surfaceHover: string;
  tableHeaderBg: string;
  text: string;
  soft: string;
  muted: string;
  subtle: string;
  placeholder: string;
  border: string;
  borderStrong: string;
  borderSubtle: string;
  orange: string;
  orangeHover: string;
  orangeSoft: string;
  orangeBorder: string;
  orangeText: string;
  green: string;
  greenSoft: string;
  greenBorder: string;
  greenText: string;
  yellow: string;
  yellowSoft: string;
  yellowBorder: string;
  yellowText: string;
  red: string;
  redSoft: string;
  redBorder: string;
  redText: string;
  blue: string;
  blueSoft: string;
  blueBorder: string;
  blueText: string;
  shadowColor: string;
};

export const DARK_COLORS: ThemeColors = {
  mode: "dark",
  isDark: true,
  bg: "#0F1317",
  bgElevated: "#151A20",
  panel: "#192028",
  panel2: "#222B36",
  bottomBarBg: "rgba(22, 28, 35, 0.96)",
  sidebarBg: "#12171D",
  topBarBg: "#141A21",
  surfaceHover: "#1F2833",
  tableHeaderBg: "#1C242E",
  text: "#F1F5F9",
  soft: "#CBD5E1",
  muted: "#94A3B8",
  subtle: "#64748B",
  placeholder: "#64748B",
  border: "#2B3544",
  borderStrong: "#3A475A",
  borderSubtle: "#212A35",
  orange: "#F97316",
  orangeHover: "#EA580C",
  orangeSoft: "rgba(249,115,22,0.14)",
  orangeBorder: "rgba(249,115,22,0.42)",
  orangeText: "#FDBA74",
  green: "#10B981",
  greenSoft: "rgba(16,185,129,0.12)",
  greenBorder: "rgba(16,185,129,0.32)",
  greenText: "#6EE7B7",
  yellow: "#F59E0B",
  yellowSoft: "rgba(245,158,11,0.12)",
  yellowBorder: "rgba(245,158,11,0.35)",
  yellowText: "#FDE68A",
  red: "#EF4444",
  redSoft: "rgba(239,68,68,0.12)",
  redBorder: "rgba(239,68,68,0.32)",
  redText: "#FCA5A5",
  blue: "#0EA5E9",
  blueSoft: "rgba(14,165,233,0.12)",
  blueBorder: "rgba(14,165,233,0.28)",
  blueText: "#BAE6FD",
  shadowColor: "#000000",
};

export const LIGHT_COLORS: ThemeColors = {
  mode: "light",
  isDark: false,
  bg: "#F3F5F7",
  bgElevated: "#E9EDF2",
  panel: "#FFFFFF",
  panel2: "#F8FAFC",
  bottomBarBg: "rgba(255, 255, 255, 0.96)",
  sidebarBg: "#FFFFFF",
  topBarBg: "#FFFFFF",
  surfaceHover: "#F1F5F9",
  tableHeaderBg: "#F8FAFC",
  text: "#0F172A",
  soft: "#334155",
  muted: "#64748B",
  subtle: "#94A3B8",
  placeholder: "#94A3B8",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  borderSubtle: "#EDF2F7",
  orange: "#EA580C",
  orangeHover: "#C2410C",
  orangeSoft: "rgba(249,115,22,0.10)",
  orangeBorder: "rgba(234,88,12,0.34)",
  orangeText: "#C2410C",
  green: "#059669",
  greenSoft: "rgba(5,150,105,0.10)",
  greenBorder: "rgba(5,150,105,0.28)",
  greenText: "#065F46",
  yellow: "#D97706",
  yellowSoft: "rgba(217,119,6,0.10)",
  yellowBorder: "rgba(217,119,6,0.30)",
  yellowText: "#92400E",
  red: "#DC2626",
  redSoft: "rgba(220,38,38,0.09)",
  redBorder: "rgba(220,38,38,0.28)",
  redText: "#991B1B",
  blue: "#0284C7",
  blueSoft: "rgba(2,132,199,0.09)",
  blueBorder: "rgba(2,132,199,0.26)",
  blueText: "#075985",
  shadowColor: "#0F172A",
};

function parseThemeValue(raw: unknown): ThemeMode | null {
  if (raw === "light" || raw === '"light"') return "light";
  if (raw === "dark" || raw === '"dark"') return "dark";
  return null;
}

function getInitialThemeSync(): ThemeMode {
  try {
    if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
      const saved = parseThemeValue(window.localStorage.getItem(THEME_STORAGE_KEY));
      if (saved) return saved;
    }
  } catch {
    // Ignore storage read restrictions
  }
  return "dark";
}

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  hydrated: boolean;
  setMode: (next: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  isDark: true,
  colors: DARK_COLORS,
  hydrated: true,
  setMode: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(getInitialThemeSync);
  const [hydrated, setHydrated] = useState<boolean>(
    () => typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );

  useEffect(() => {
    let mounted = true;
    storage
      .getItem<string>(THEME_STORAGE_KEY, "dark")
      .then((saved) => {
        if (!mounted) return;
        const parsed = parseThemeValue(saved);
        if (parsed) setModeState(parsed);
      })
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const colors = mode === "light" ? LIGHT_COLORS : DARK_COLORS;

  useEffect(() => {
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      root.dataset.theme = mode;
      root.style.colorScheme = mode;
      root.style.backgroundColor = colors.bg;
      if (document.body) {
        document.body.style.backgroundColor = colors.bg;
      }
    }
  }, [mode, colors.bg]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
    } catch {
      // Ignore web localStorage failure
    }
    void storage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try {
        if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        }
      } catch {
        // Ignore web localStorage failure
      }
      void storage.setItem(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === "dark",
      colors,
      hydrated,
      setMode,
      toggleTheme,
    }),
    [mode, colors, hydrated, setMode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (colors: ThemeColors) => T
): T {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create(factory(colors)), [colors, factory]);
}
