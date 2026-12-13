import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/servicevault";
import type { ChatConversationItem, ChatMessageItem, EquipmentCategory, EquipmentItem, ServiceCaseItem, User } from "@/src/types";
import {
  BackTitle,
  Button,
  C,
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  Field,
  Icon,
  Loading,
  SectionTitle,
  Status,
  SuccessBanner,
  styles,
} from "@/src/components";

export function AssistantScreen({
  user,
  categories,
  initialEquipment,
  initialCase,
  onClearInitial,
  onOpenCase,
}: {
  user: User;
  categories: EquipmentCategory[];
  initialEquipment?: EquipmentItem | null;
  initialCase?: ServiceCaseItem | null;
  onClearInitial: () => void;
  onOpenCase: (caseId: string) => void;
}) {
  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [activeConv, setActiveConv] = useState<ChatConversationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [providerMode, setProviderMode] = useState<string>("rule_kb_fallback");

  const [creating, setCreating] = useState(Boolean(initialEquipment || initialCase));
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    initialCase?.category_id || initialEquipment?.category_id || categories[0]?.id || "hvac"
  );
  const [selectedEquipmentId, setSelectedEquipmentId] = useState(initialEquipment?.id || "");
  const [initialQuestion, setInitialQuestion] = useState(
    initialCase
      ? `Summarize case ${initialCase.case_number} and suggest safe troubleshooting checks.`
      : ""
  );
  const [messageInput, setMessageInput] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (initialEquipment) {
      setSelectedEquipmentId(initialEquipment.id);
      setSelectedCategoryId(initialEquipment.category_id);
      setCreating(true);
      setActiveConv(null);
      onClearInitial();
    } else if (initialCase) {
      setSelectedCategoryId(initialCase.category_id);
      setSelectedEquipmentId(initialCase.equipment_id || "");
      setInitialQuestion(`Summarize case ${initialCase.case_number} and recommend next diagnostic steps.`);
      setCreating(true);
      setActiveConv(null);
      onClearInitial();
    }
  }, [initialEquipment, initialCase]);

  async function loadInitial() {
    setBusy(true);
    setError("");
    try {
      const [convRes, statusRes, eqRes] = await Promise.all([
        api.assistantConversations(),
        api.assistantStatus(),
        api.equipmentList().catch(() => ({ items: [] })),
      ]);
      setConversations(convRes.items || []);
      setProviderMode(statusRes.provider_mode || "rule_kb_fallback");
      setEquipment(eqRes.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openConversation(conv: ChatConversationItem) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.assistantMessages(conv.id);
      setActiveConv(res.conversation);
      setMessages(res.messages || []);
      setCreating(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function startConversation() {
    setBusy(true);
    setError("");
    try {
      const res = await api.assistantCreateConversation({
        category_id: selectedCategoryId,
        equipment_id: selectedEquipmentId || undefined,
        linked_case_id: initialCase?.id || undefined,
        initial_message: initialQuestion.trim(),
      });
      setActiveConv(res.conversation);
      setMessages(res.messages || []);
      setInitialQuestion("");
      setCreating(false);
      await loadInitial();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendFollowUp() {
    if (!activeConv || !messageInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.assistantSendMessage(activeConv.id, messageInput.trim());
      setActiveConv(res.conversation);
      setMessages([...messages, res.user_message, res.assistant_message]);
      setMessageInput("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function createRequestFromChat() {
    if (!activeConv) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.assistantCreateServiceRequest(activeConv.id, {
        equipment_id: activeConv.equipment_id || selectedEquipmentId || undefined,
        category_id: activeConv.category_id || selectedCategoryId,
      });
      setActiveConv(res.conversation);
      setSuccess(res.message);
      await openConversation(res.conversation);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (creating) {
    return (
      <View style={styles.rowGap}>
        <BackTitle
          title="New AI consultation"
          copy="Equipment-aware troubleshooting & triage support."
          onBack={() => setCreating(false)}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <View style={styles.notice}>
          <Icon name="robot-outline" size={18} color={C.blue} />
          <Text style={styles.noticeText}>
            Active engine: {providerMode === "rule_kb_fallback" ? "Offline Rules + Knowledge Base Fallback" : providerMode.toUpperCase()}. AI provides recommendations only, never verified diagnoses.
          </Text>
        </View>

        <Card>
          <Text style={styles.formEyebrow}>SERVICE CATEGORY</Text>
          <View style={[styles.chipWrap, { marginBottom: 14 }]}>
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                active={selectedCategoryId === cat.id}
                onPress={() => setSelectedCategoryId(cat.id)}
              />
            ))}
          </View>

          {equipment.length > 0 && (
            <>
              <Text style={styles.formEyebrow}>LINK REGISTERED EQUIPMENT (OPTIONAL)</Text>
              <View style={[styles.chipWrap, { marginBottom: 14 }]}>
                <Chip label="None" active={selectedEquipmentId === ""} onPress={() => setSelectedEquipmentId("")} />
                {equipment.slice(0, 6).map((eq) => (
                  <Chip
                    key={eq.id}
                    label={`${eq.brand} ${eq.equipment_type}`}
                    active={selectedEquipmentId === eq.id}
                    onPress={() => {
                      setSelectedEquipmentId(eq.id);
                      setSelectedCategoryId(eq.category_id);
                    }}
                  />
                ))}
              </View>
            </>
          )}

          <Field
            label="ASK A TROUBLESHOOTING QUESTION *"
            value={initialQuestion}
            onChangeText={setInitialQuestion}
            multiline
            placeholder="Describe symptoms, error codes, or ask what to check before assigning a technician..."
          />
        </Card>

        <Button
          label={busy ? "Analyzing..." : "Start Consultation"}
          icon="send"
          onPress={startConversation}
          disabled={busy || initialQuestion.trim().length < 3}
        />
      </View>
    );
  }

  if (activeConv) {
    return (
      <View style={styles.rowGap}>
        <BackTitle
          title={activeConv.title}
          copy={activeConv.equipment_label || activeConv.category_id || "AI Triage"}
          onBack={() => setActiveConv(null)}
        />
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        {activeConv.linked_case_id ? (
          <Button
            label="Open Linked Service Case"
            icon="clipboard-text-outline"
            secondary
            small
            onPress={() => onOpenCase(activeConv.linked_case_id!)}
          />
        ) : (user.role === "customer" || user.role === "manager") ? (
          <Button
            label="Create Service Request from Consultation"
            icon="wrench-outline"
            secondary
            small
            onPress={createRequestFromChat}
            disabled={busy}
          />
        ) : null}

        <View style={{ gap: 12 }}>
          {messages.map((m) => (
            <Card
              key={m.id}
              accent={m.sender === "user"}
              style={m.sender === "system" ? { borderColor: C.blue } : undefined}
            >
              <View style={local.msgHeader}>
                <Status
                  label={m.sender === "user" ? "YOU" : m.sender === "system" ? "SYSTEM" : "SERVICEVAULT AI"}
                  color={m.sender === "user" ? C.orange : m.sender === "system" ? C.blue : C.green}
                />
                {m.provider_mode && m.sender === "assistant" && (
                  <Text style={local.modeBadge}>{m.provider_mode}</Text>
                )}
              </View>
              <Text style={local.msgText}>{m.content}</Text>

              {m.structured?.safety_notice && (
                <View style={[styles.warnNotice, { marginTop: 10 }]}>
                  <Icon name="alert-outline" color={C.yellow} size={16} />
                  <Text style={styles.warnNoticeText}>{m.structured.safety_notice}</Text>
                </View>
              )}

              {m.structured?.possible_causes?.length ? (
                <View style={local.structBlock}>
                  <Text style={styles.formEyebrow}>POSSIBLE CAUSES (ADVISORY)</Text>
                  {m.structured.possible_causes.map((c) => (
                    <Text key={c} style={local.bullet}>• {c}</Text>
                  ))}
                </View>
              ) : null}

              {m.structured?.safe_checks?.length ? (
                <View style={local.structBlock}>
                  <Text style={styles.formEyebrow}>SAFE CHECKS</Text>
                  {m.structured.safe_checks.map((c) => (
                    <Text key={c} style={local.bullet}>• {c}</Text>
                  ))}
                </View>
              ) : null}

              {m.structured?.follow_up_questions?.length ? (
                <View style={local.structBlock}>
                  <Text style={styles.formEyebrow}>DETAILS TO COLLECT BEFORE DISPATCH</Text>
                  {m.structured.follow_up_questions.map((q) => (
                    <Text key={q} style={local.bullet}>• {q}</Text>
                  ))}
                </View>
              ) : null}

              {m.structured?.matched_articles?.length ? (
                <View style={local.structBlock}>
                  <Text style={styles.formEyebrow}>KNOWLEDGE BASE MATCHES</Text>
                  {m.structured.matched_articles.map((a) => (
                    <Text key={a.id} style={local.bullet}>• {a.title} — {a.summary}</Text>
                  ))}
                </View>
              ) : null}

              {m.structured?.matched_cases?.length ? (
                <View style={local.structBlock}>
                  <Text style={styles.formEyebrow}>SIMILAR HISTORICAL CASES</Text>
                  {m.structured.matched_cases.map((hc) => (
                    <Text key={hc.id} style={local.bullet}>
                      • {hc.equipment_type}: {hc.diagnosis} ({hc.resolution})
                    </Text>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
        </View>

        <Card>
          <Field
            label="FOLLOW-UP QUESTION"
            value={messageInput}
            onChangeText={setMessageInput}
            placeholder="Ask for next steps, safety checks, or parts info..."
          />
          <Button
            label={busy ? "Thinking..." : "Send Message"}
            icon="send"
            onPress={sendFollowUp}
            disabled={busy || messageInput.trim().length < 2}
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.rowGap}>
      <SectionTitle
        eyebrow="INTELLIGENT TRIAGE"
        title="ServiceVault AI Assistant"
        action={<Button label="New Chat" icon="plus" small onPress={() => setCreating(true)} />}
      />
      {error ? <ErrorBanner message={error} /> : null}

      <View style={styles.notice}>
        <Icon name="robot-outline" size={18} color={C.blue} />
        <Text style={styles.noticeText}>
          Mode: {providerMode === "rule_kb_fallback" ? "Rules + KB Offline Fallback" : providerMode.toUpperCase()}. Grounded in your equipment, historical cases, and Knowledge Base.
        </Text>
      </View>

      {busy && conversations.length === 0 ? (
        <Loading label="Loading conversations..." />
      ) : conversations.length === 0 ? (
        <Card>
          <EmptyState
            icon="robot-outline"
            title="No AI consultations yet"
            copy="Ask troubleshooting questions, interpret symptoms, or summarize a service case."
            action={<Button label="Start AI Consultation" icon="plus" onPress={() => setCreating(true)} />}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {conversations.map((c) => (
            <Pressable key={c.id} onPress={() => openConversation(c)}>
              <Card>
                <View style={local.msgHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.convTitle}>{c.title}</Text>
                    <Text style={local.convSub}>
                      {c.equipment_label || c.category_id || "General"} {c.linked_case_id ? "· Linked to case" : ""}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={18} color={C.muted} />
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  msgHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  modeBadge: { color: C.muted, fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
  msgText: { color: C.text, fontSize: 14, lineHeight: 20, marginTop: 8 },
  structBlock: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#26303D", gap: 4 },
  bullet: { color: C.soft, fontSize: 12, lineHeight: 18 },
  convTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  convSub: { color: C.muted, fontSize: 12, marginTop: 3 },
});
