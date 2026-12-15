import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type {
  ChatConversationItem,
  ChatMessageItem,
  DiagnosticPath,
  EquipmentCategory,
  EquipmentItem,
  EquipmentPassportDetail,
  EquipmentPassportSummary,
  NotificationItem,
  Role,
  ServiceCaseItem,
  Symptom,
  User,
} from "./types";

export * from "./types";

const RAW_BACKEND_URL = (
  Constants.expoConfig?.extra?.backendUrl ||
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  ""
).replace(/\/+$/, "");

function resolveBackendUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const host = window.location.hostname;
    const isLocalBrowser = host === "localhost" || host === "127.0.0.1";
    if (!RAW_BACKEND_URL) {
      // Same-origin relative /api/* routing for Vercel rewrites
      return "";
    }
    if (!isLocalBrowser && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(RAW_BACKEND_URL)) {
      return "";
    }
  }
  return RAW_BACKEND_URL;
}

export const BACKEND_URL = resolveBackendUrl();

function canUseBackend(): boolean {
  return Platform.OS === "web" || Boolean(BACKEND_URL);
}

const SESSION_KEY = "servicevault_session";
const TOKEN_KEY = "servicevault_token";

const VALID_ROLES: ReadonlySet<string> = new Set([
  "customer",
  "technician",
  "senior",
  "manager",
]);

function normalizeUser(raw: any): User {
  if (!raw || typeof raw.role !== "string") {
    throw new Error("Authenticated user role is missing.");
  }
  const normalizedRole = raw.role.trim().toLowerCase();
  if (!VALID_ROLES.has(normalizedRole)) {
    throw new Error(`Unsupported user role: ${raw.role}`);
  }
  return {
    ...raw,
    role: normalizedRole as Role,
  };
}

let onSessionExpiredCallback: (() => void) | null = null;
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpiredCallback = handler;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!canUseBackend()) {
    throw new Error(
      "Backend URL is missing. Configure EXPO_PUBLIC_BACKEND_URL."
    );
  }

  const isPublicAuth =
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/accept-invite";

  const token = isPublicAuth ? null : await AsyncStorage.getItem(TOKEN_KEY);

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
    if (response.status === 401 && !isPublicAuth) {
      await clearLocalSession();
      if (onSessionExpiredCallback) {
        onSessionExpiredCallback();
      }
    }

    const err = new Error(
      body.detail ||
        body.message ||
        `Request failed with status ${response.status}.`
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return body as T;
}

export const api = {
  health: () => request<any>("/health"),

  login: async (email: string, password: string) => {
    const result = await request<{
      user: any;
      session_id: string;
      expires_at?: string;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  register: async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const result = await request<{
      user: any;
      session_id: string;
      expires_at?: string;
    }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  acceptInvite: async (payload: {
    invite_code: string;
    name?: string;
    password: string;
    phone?: string;
  }) => {
    const result = await request<{
      user: any;
      session_id: string;
      expires_at?: string;
    }>("/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  me: async () => {
    const result = await request<{ user: any; expires_at?: string }>("/auth/me");
    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  updateMe: async (payload: { name?: string; phone?: string }) => {
    const result = await request<{ user: any; message: string }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return {
      ...result,
      user: normalizeUser(result.user),
    };
  },

  logout: async () => {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token && canUseBackend()) {
      try {
        await fetch(`${BACKEND_URL}/api/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
      } catch {
        // Always clear local session even if backend is temporarily unreachable
      }
    }
    await clearLocalSession();
  },

  categories: () =>
    request<{ items: EquipmentCategory[] }>("/categories"),

  equipmentList: () =>
    request<{ items: EquipmentItem[] }>("/equipment"),

  equipmentCreate: (payload: any) =>
    request<{ equipment: EquipmentItem; message: string }>("/equipment", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  equipmentUpdate: (id: string, payload: any) =>
    request<{ equipment: EquipmentItem; message: string }>(`/equipment/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  equipmentHistory: (id: string) =>
    request<{ equipment: EquipmentItem; cases: ServiceCaseItem[] }>(
      `/equipment/${id}/history`
    ),

  dashboard: () => request<any>("/dashboard"),

  notifications: () =>
    request<{ items: NotificationItem[]; unread_count: number }>("/notifications"),

  markNotificationRead: (id: string) =>
    request<any>(`/notifications/${id}/read`, { method: "POST" }),

  markAllNotificationsRead: () =>
    request<any>("/notifications/read-all", { method: "POST" }),

  casesList: (params?: { status?: string; category_id?: string; priority?: string; equipment_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.category_id) qs.set("category_id", params.category_id);
    if (params?.priority) qs.set("priority", params.priority);
    if (params?.equipment_id) qs.set("equipment_id", params.equipment_id);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ items: ServiceCaseItem[]; count: number }>(`/cases${suffix}`);
  },

  caseDetail: (id: string) =>
    request<{ case: ServiceCaseItem }>(`/cases/${id}`),

  createServiceRequest: (payload: any) =>
    request<{ case: ServiceCaseItem; message: string }>("/cases/request", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  assignCase: (id: string, technicianId: string) =>
    request<{ case: ServiceCaseItem; message: string }>(`/cases/${id}/assign`, {
      method: "POST",
      body: JSON.stringify({ technician_id: technicianId }),
    }),

  updateCaseStatus: (id: string, status: string) =>
    request<{ case: ServiceCaseItem; message: string }>(`/cases/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  addCaseFinding: (id: string, finding: string, severity = "INFO") =>
    request<any>(`/cases/${id}/findings`, {
      method: "POST",
      body: JSON.stringify({ finding, severity }),
    }),

  addRepairAction: (
    id: string,
    payload: { action_taken: string; parts_replaced?: string; duration_minutes?: number }
  ) =>
    request<any>(`/cases/${id}/repairs`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resolveCase: (id: string, payload: any) =>
    request<{ case: ServiceCaseItem; knowledge_added: boolean; message: string }>(
      `/cases/${id}/resolve`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  reviewCase: (id: string, action: string, note = "") =>
    request<{ case: ServiceCaseItem; message: string }>(`/cases/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),

  symptomsList: (categoryId?: string) => {
    const suffix = categoryId ? `?category_id=${encodeURIComponent(categoryId)}` : "";
    return request<{ items: Symptom[] }>(`/diagnosis/symptoms${suffix}`);
  },

  extract: (payload: {
    description: string;
    category_id?: string;
    equipment_type: string;
    brand: string;
    model: string;
  }) =>
    request<{
      symptoms: Symptom[];
      source: string;
      note: string;
      category_id?: string;
      diagnostic_coverage?: string;
    }>("/diagnosis/extract", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  rank: (payload: {
    category_id?: string;
    equipment_type: string;
    brand: string;
    model: string;
    symptoms: string[];
    custom_symptoms?: string[];
  }) =>
    request<{
      recommended: DiagnosticPath | null;
      alternatives: DiagnosticPath[];
      method: string;
      diagnostic_coverage?: string;
      coverage_note?: string;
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

  knowledge: (params?: { category_id?: string; q?: string; symptom?: string; include_pending?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category_id) qs.set("category_id", params.category_id);
    if (params?.q) qs.set("q", params.q);
    if (params?.symptom) qs.set("symptom", params.symptom);
    if (params?.include_pending) qs.set("include_pending", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<any>(`/knowledge${suffix}`);
  },

  createKnowledgeArticle: (payload: any) =>
    request<any>("/knowledge/articles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reviewKnowledgeArticle: (id: string, action: string, note = "") =>
    request<any>(`/knowledge/articles/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),

  reviews: () =>
    request<{
      items: any[];
      pending_cases?: ServiceCaseItem[];
      pending_articles?: any[];
      count: number;
    }>("/reviews"),

  review: (id: string, action: string, note = "", editedDescription?: string) =>
    request<any>(`/reviews/${id}`, {
      method: "POST",
      body: JSON.stringify({
        action,
        note,
        ...(editedDescription ? { description: editedDescription } : {}),
      }),
    }),

  analytics: () => request<any>("/analytics"),

  adminUsers: () => request<{ items: User[] }>("/admin/users"),
  adminTechnicians: () => request<{ items: User[] }>("/admin/technicians"),
  adminInvitations: () => request<{ items: any[] }>("/admin/invitations"),
  adminCreateInvitation: (payload: {
    email: string;
    name: string;
    role: string;
    title?: string;
  }) =>
    request<{ invitation: any; message: string }>("/admin/invitations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminRevokeInvitation: (id: string) =>
    request<any>(`/admin/invitations/${id}/revoke`, { method: "POST" }),
  adminUpdateUserRole: (id: string, payload: { role?: string; active?: boolean }) =>
    request<any>(`/admin/users/${id}/role`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  saveCategory: (payload: {
    id: string;
    name: string;
    description?: string;
    icon?: string;
    diagnostic_coverage?: string;
    coverage_note?: string;
    equipment_types?: string[];
  }) =>
    request<{ category: EquipmentCategory }>("/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  assistantStatus: () =>
    request<{ provider_mode: string; fallback_available: boolean }>("/assistant/status"),

  assistantConversations: () =>
    request<{ items: ChatConversationItem[] }>("/assistant/conversations"),

  assistantCreateConversation: (payload: {
    equipment_id?: string;
    category_id?: string;
    linked_case_id?: string;
    title?: string;
    initial_message?: string;
  }) =>
    request<{
      conversation: ChatConversationItem;
      messages: ChatMessageItem[];
    }>("/assistant/conversations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  assistantMessages: (conversationId: string) =>
    request<{
      conversation: ChatConversationItem;
      messages: ChatMessageItem[];
    }>(`/assistant/conversations/${conversationId}/messages`),

  assistantSendMessage: (conversationId: string, content: string) =>
    request<{
      conversation: ChatConversationItem;
      user_message: ChatMessageItem;
      assistant_message: ChatMessageItem;
    }>(`/assistant/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),

  assistantCreateServiceRequest: (
    conversationId: string,
    payload: {
      equipment_id?: string;
      category_id?: string;
      priority?: string;
      problem_description?: string;
    }
  ) =>
    request<{
      case: ServiceCaseItem;
      conversation: ChatConversationItem;
      message: string;
    }>(`/assistant/conversations/${conversationId}/create-request`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  passportList: (params?: { q?: string; category_id?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.category_id) qs.set("category_id", params.category_id);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ items: EquipmentPassportSummary[] }>(`/equipment-passport${suffix}`);
  },

  passportLookup: (qr: string) =>
    request<{ passport: EquipmentPassportDetail }>(
      `/equipment-passport/lookup?qr=${encodeURIComponent(qr)}`
    ),

  passportByEquipment: (equipmentId: string) =>
    request<{ passport: EquipmentPassportDetail }>(
      `/equipment-passport/equipment/${encodeURIComponent(equipmentId)}`
    ),

  passportCreateCase: (
    equipmentId: string,
    payload: {
      priority: string;
      problem_description: string;
      assign_to_self?: boolean;
    }
  ) =>
    request<{ case: ServiceCaseItem; message: string }>(
      `/equipment-passport/equipment/${encodeURIComponent(equipmentId)}/cases`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

export async function saveSession(
  user: User,
  sessionId: string
): Promise<void> {
  const safeUser = normalizeUser(user);
  await AsyncStorage.multiSet([
    [SESSION_KEY, JSON.stringify(safeUser)],
    [TOKEN_KEY, sessionId],
  ]);
}

export async function readSession(): Promise<User | null> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) {
    await clearLocalSession();
    return null;
  }

  // Validate stored session against backend so expired or revoked sessions are caught immediately.
  if (canUseBackend()) {
    try {
      const me = await api.me();
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(me.user));
      return me.user;
    } catch {
      await clearLocalSession();
      return null;
    }
  }

  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return normalizeUser(JSON.parse(raw));
  } catch {
    await clearLocalSession();
    return null;
  }
}

export async function clearLocalSession(): Promise<void> {
  await AsyncStorage.multiRemove([SESSION_KEY, TOKEN_KEY]);
}

export const clearSession = clearLocalSession;
