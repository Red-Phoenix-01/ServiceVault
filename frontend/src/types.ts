export type Role = "customer" | "technician" | "senior" | "manager";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  phone?: string | null;
  active?: boolean;
  created_at?: string | null;
};

export type EquipmentCategory = {
  id: string;
  name: string;
  description: string;
  icon: string;
  diagnostic_coverage: "FULL_STRUCTURED" | "GUIDED_AI_ASSISTED" | "TRIAGE_ONLY";
  coverage_note: string;
  equipment_types: string[];
  display_order: number;
  symptom_count?: number;
  cause_count?: number;
};

export type EquipmentItem = {
  id: string;
  owner_id: string;
  owner_name?: string;
  category_id: string;
  category_name?: string;
  diagnostic_coverage?: string;
  equipment_type: string;
  brand: string;
  model?: string;
  serial_number?: string;
  purchase_date?: string;
  installation_date?: string;
  warranty_info?: string;
  location?: string;
  description?: string;
  metadata_json?: string;
  created_at?: string;
  service_count?: number;
};

export type Symptom = {
  id: string;
  label: string;
  category_id?: string;
  description?: string;
  custom?: boolean;
};

export type Check = {
  id: string;
  name: string;
  prompt: string;
  result?: string;
};

export type DiagnosticPath = {
  id?: string;
  cause_id: string;
  name: string;
  description?: string;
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

export type CaseHistoryItem = {
  id: string;
  event_type: string;
  from_status?: string | null;
  to_status?: string | null;
  actor_name?: string | null;
  note?: string | null;
  created_at?: string | null;
};

export type CaseFindingItem = {
  id: string;
  finding: string;
  severity: string;
  author_name?: string | null;
  created_at?: string | null;
};

export type RepairActionItem = {
  id: string;
  action_taken: string;
  parts_replaced?: string | null;
  duration_minutes?: number | null;
  technician_name?: string | null;
  created_at?: string | null;
};

export type ServiceCaseItem = {
  id: string;
  case_number: string;
  customer_id?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  equipment_id?: string | null;
  category_id: string;
  category_name?: string;
  equipment_type: string;
  brand: string;
  model: string;
  problem_description: string;
  symptoms: string[];
  symptom_labels?: string[];
  custom_symptoms?: string[];
  ai_observations?: string | null;
  priority: string;
  cause_id?: string | null;
  technician_id?: string | null;
  technician?: string | null;
  technician_name?: string | null;
  actual_diagnosis?: string | null;
  repair_performed?: string | null;
  resolution?: string | null;
  parts_used?: string | null;
  outcome?: string | null;
  resolution_minutes?: number | null;
  check_results?: any[];
  successful: boolean;
  status: string;
  knowledge_status: string;
  review_note?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  findings?: CaseFindingItem[];
  repair_actions?: RepairActionItem[];
  history?: CaseHistoryItem[];
  reviews?: any[];
  created_at?: string | null;
  resolved_at?: string | null;
};

export type KnowledgeArticleItem = {
  id: string;
  category_id: string;
  category_name?: string;
  title: string;
  summary: string;
  diagnostic_procedure?: string | null;
  repair_solution?: string | null;
  safety_warning?: string | null;
  equipment_type?: string | null;
  cause_id?: string | null;
  author_name?: string | null;
  approved_by?: string | null;
  status: string;
  created_at?: string | null;
};

export type ChatConversationItem = {
  id: string;
  title: string;
  category_id?: string | null;
  equipment_id?: string | null;
  equipment_label?: string | null;
  linked_case_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type ChatMessageItem = {
  id: string;
  sender: "user" | "assistant" | "system";
  content: string;
  provider_mode?: string | null;
  structured?: {
    possible_causes?: string[];
    safe_checks?: string[];
    follow_up_questions?: string[];
    safety_notice?: string;
    matched_articles?: { id: string; title: string; summary: string; safety_warning?: string }[];
    matched_cases?: { id: string; equipment_type: string; diagnosis: string; resolution: string }[];
    suggest_service_request?: boolean;
    detected_symptoms?: string[];
  } | null;
  created_at: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  reference_id?: string | null;
  read: boolean;
  created_at: string;
};

export type EquipmentPassportSummary = {
  id: string;
  qr_identity: string;
  name: string;
  category_id: string;
  category_name: string;
  manufacturer: string;
  brand: string;
  equipment_type: string;
  model?: string | null;
  serial_number?: string | null;
  status: string;
  customer_name?: string | null;
  location?: string | null;
  total_cases: number;
  open_cases: number;
  last_service_at?: string | null;
};

export type PassportServiceCase = {
  id: string;
  case_number: string;
  status: string;
  priority: string;
  problem_description: string;
  actual_diagnosis?: string | null;
  repair_performed?: string | null;
  parts_used?: string | null;
  outcome?: string | null;
  successful: boolean;
  resolution_minutes?: number | null;
  technician_id?: string | null;
  technician_name?: string | null;
  reviewed_by?: string | null;
  created_at?: string | null;
  resolved_at?: string | null;
  findings?: CaseFindingItem[];
  repair_actions?: RepairActionItem[];
};

export type EquipmentPassportDetail = {
  qr_identity: string;
  equipment: {
    id: string;
    qr_identity: string;
    name: string;
    category_id: string;
    category_name: string;
    diagnostic_coverage?: string | null;
    manufacturer: string;
    brand: string;
    equipment_type: string;
    model?: string | null;
    serial_number?: string | null;
    status: string;
    customer_id?: string | null;
    customer_name?: string | null;
    location?: string | null;
    purchase_date?: string | null;
    installation_date?: string | null;
    warranty_info?: string | null;
    description?: string | null;
    created_at?: string | null;
  };
  summary: {
    total_cases: number;
    open_cases: number;
    resolved_cases: number;
    last_service_at?: string | null;
  };
  service_history: PassportServiceCase[];
};
