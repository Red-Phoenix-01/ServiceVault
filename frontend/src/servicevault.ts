
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BACKEND_URL = (
  Constants.expoConfig?.extra?.backendUrl ||
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  ""
).replace(/\/+$/, "");

const SESSION_KEY = "servicevault_session";
const TOKEN_KEY = "servicevault_token";

export type Role = "technician" | "senior" | "manager";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
};

export type Symptom = {
  id: string;
  label: string;
};

export type Check = {
  id: string;
  name: string;
  prompt: string;
  result?: string;
};

export type DiagnosticPath = {
  cause_id: string;
  name: string;
  score: number;
  evidence: string;
  matched_symptoms: string[];
  why: string[];
  checks: Check[];
  cases: any[];
  solutions: any[];
  failure_pattern: string;
  compatibility: string;
  confidence: string;
};

function normalizeUser(raw: any): User {
  return {
    ...raw,
    role: String(raw.role || "technician").toLowerCase() as Role,
  };
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!BACKEND_URL) {
    throw new Error(
      "Backend URL is missing. Configure EXPO_PUBLIC_BACKEND_URL."
    );
  }

  const isLogin = path === "/auth/login";

  const token = isLogin
    ? null
    : await AsyncStorage.getItem(TOKEN_KEY);

  const response = await fetch(`${BACKEND_URL}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !isLogin) {
      await clearSession();
    }

    throw new Error(
      body.detail ||
      body.message ||
      `Request failed with status ${response.status}.`
    );
  }

  return body as T;
}

export const api = {
  login: async (email: string, password: string) => {
    const result = await request<{
      user: any;
      session_id: string;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  dashboard: () => request<any>("/dashboard"),

  extract: (payload: {
    description: string;
    equipment_type: string;
    brand: string;
    model: string;
  }) =>
    request<{
      symptoms: Symptom[];
      source: string;
      note: string;
    }>("/diagnosis/extract", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  rank: (payload: {
    equipment_type: string;
    brand: string;
    model: string;
    symptoms: string[];
  }) =>
    request<{
      recommended: DiagnosticPath;
      alternatives: DiagnosticPath[];
      method: string;
    }>("/diagnosis/rank", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createCase: (payload: any) =>
    request<{
      case: any;
      knowledge_added: boolean;
      message: string;
    }>("/cases", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  knowledge: () => request<any>("/knowledge"),

  reviews: () =>
    request<{
      items: any[];
      count: number;
    }>("/reviews"),

  review: (id: string, action: string, note = "") =>
    request<any>(`/reviews/${id}`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),

  analytics: () => request<any>("/analytics"),
};

export async function saveSession(
  user: User,
  sessionId: string
): Promise<void> {
  await AsyncStorage.multiSet([
    [SESSION_KEY, JSON.stringify(user)],
    [TOKEN_KEY, sessionId],
  ]);
}

export async function readSession(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);

  if (!raw) return null;

  try {
    return normalizeUser(JSON.parse(raw));
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.multiRemove([
    SESSION_KEY,
    TOKEN_KEY,
  ]);
}
