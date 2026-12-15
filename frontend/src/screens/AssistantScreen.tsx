import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { api } from "@/src/servicevault";
import type {
  ChatConversationItem,
  ChatMessageItem,
  EquipmentCategory,
  EquipmentItem,
  ServiceCaseItem,
  User,
} from "@/src/types";
import {
  BackTitle,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  Field,
  Icon,
  Loading,
  Status,
  SuccessBanner,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

function formatProviderLabel(mode?: string | null): string {
  if (!mode || mode === "rule_kb_fallback") return "Rules + KB Fallback";
  return mode.toUpperCase();
}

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
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;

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

  const isFallbackMode = providerMode === "rule_kb_fallback";

  const engineNotice = (
    <View style={isFallbackMode ? shared.warnNotice : shared.notice}>
      <Icon
        name={isFallbackMode ? "database-search-outline" : "robot-outline"}
        size={18}
        color={isFallbackMode ? colors.yellow : colors.blue}
      />
      <Text style={isFallbackMode ? shared.warnNoticeText : shared.noticeText}>
        Engine: {formatProviderLabel(providerMode)}.{" "}
        {user.role === "customer"
          ? "Provides safe preliminary checks and advisory triage only — never attempt live electrical or sealed refrigerant repairs."
          : "AI provides advisory triage grounded in Knowledge Base & historical cases, never a confirmed diagnosis."}
      </Text>
    </View>
  );

  const newConsultationPane = (
    <View style={local.stack}>
      {!isDesktop && (
        <BackTitle
          title="New AI Consultation"
          copy="Equipment-aware troubleshooting & triage support."
          onBack={() => setCreating(false)}
        />
      )}
      {error ? <ErrorBanner message={error} /> : null}
      {engineNotice}

      <Card>
        <Text style={shared.formEyebrow}>1. SERVICE CATEGORY</Text>
        <View style={[shared.chipWrap, { marginBottom: 14 }]}>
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
            <Text style={shared.formEyebrow}>2. LINK REGISTERED EQUIPMENT (OPTIONAL)</Text>
            <View style={[shared.chipWrap, { marginBottom: 14 }]}>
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
          label="3. ASK A TROUBLESHOOTING QUESTION *"
          value={initialQuestion}
          onChangeText={setInitialQuestion}
          multiline
          placeholder="Describe symptoms, error codes, or ask what safe preliminary checks to run..."
        />

        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          <Button
            label={busy ? "Analyzing..." : "Start Consultation"}
            icon="send"
            onPress={startConversation}
            disabled={busy || initialQuestion.trim().length < 3}
          />
          {conversations.length > 0 && (
            <Button label="Cancel" secondary onPress={() => setCreating(false)} disabled={busy} />
          )}
        </View>
      </Card>
    </View>
  );

  const threadPane = activeConv ? (
    <View style={local.stack}>
      <Card style={{ paddingVertical: 14 }}>
        <View style={local.threadHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {!isDesktop && (
              <Pressable onPress={() => setActiveConv(null)} style={{ marginBottom: 6 }}>
                <Text style={local.link}>← All Consultations</Text>
              </Pressable>
            )}
            <Text style={local.threadTitle} numberOfLines={1}>{activeConv.title}</Text>
            <Text style={local.convSub} numberOfLines={1}>
              {activeConv.equipment_label || activeConv.category_id || "General Triage"}
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <Status
              label={formatProviderLabel(providerMode)}
              color={isFallbackMode ? colors.yellow : colors.green}
            />
            {activeConv.linked_case_id ? (
              <Button
                label="Open Linked Case"
                icon="clipboard-text-outline"
                secondary
                small
                onPress={() => onOpenCase(activeConv.linked_case_id!)}
              />
            ) : (user.role === "customer" || user.role === "manager") ? (
              <Button
                label="Create Service Request"
                icon="wrench-outline"
                small
                onPress={createRequestFromChat}
                disabled={busy}
              />
            ) : null}
          </View>
        </View>
      </Card>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <View style={{ gap: 14 }}>
        {messages.map((m) => {
          const isUser = m.sender === "user";
          const isSystem = m.sender === "system";
          const isMsgFallback = m.provider_mode === "rule_kb_fallback";

          return (
            <View
              key={m.id}
              style={[
                local.messageWrap,
                isUser && local.messageWrapUser,
              ]}
            >
              <Card
                accent={isUser}
                style={[
                  local.messageCard,
                  isUser && local.userBubble,
                  isSystem && { borderColor: colors.blueBorder, backgroundColor: colors.blueSoft },
                ]}
              >
                <View style={local.msgHeader}>
                  <Status
                    label={isUser ? "YOU" : isSystem ? "SYSTEM" : "SERVICEVAULT AI"}
                    color={isUser ? colors.orange : isSystem ? colors.blue : colors.green}
                  />
                  {m.provider_mode && m.sender === "assistant" && (
                    <View style={[local.modeChip, isMsgFallback && local.modeChipFallback]}>
                      <Text style={local.modeBadge}>
                        {isMsgFallback ? "RULE + KB FALLBACK" : `${m.provider_mode.toUpperCase()} AI`}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={local.msgText}>{m.content}</Text>

                {m.structured?.safety_notice && (
                  <View style={[shared.warnNotice, { marginTop: 12 }]}>
                    <Icon name="shield-alert-outline" color={colors.yellow} size={17} />
                    <Text style={shared.warnNoticeText}>{m.structured.safety_notice}</Text>
                  </View>
                )}

                {m.structured?.possible_causes?.length ? (
                  <View style={local.structBlock}>
                    <Text style={shared.formEyebrow}>POSSIBLE CAUSES (ADVISORY)</Text>
                    {m.structured.possible_causes.map((c) => (
                      <View key={c} style={local.bulletRow}>
                        <Icon name="circle-small" size={16} color={colors.orange} />
                        <Text style={local.bullet}>{c}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {m.structured?.safe_checks?.length ? (
                  <View style={local.structBlock}>
                    <Text style={shared.formEyebrow}>SAFE PRELIMINARY CHECKS</Text>
                    {m.structured.safe_checks.map((c, idx) => (
                      <View key={c} style={local.bulletRow}>
                        <Text style={local.stepNum}>{idx + 1}.</Text>
                        <Text style={local.bullet}>{c}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {m.structured?.follow_up_questions?.length ? (
                  <View style={local.structBlock}>
                    <Text style={shared.formEyebrow}>DETAILS TO COLLECT BEFORE DISPATCH</Text>
                    {m.structured.follow_up_questions.map((q) => (
                      <View key={q} style={local.bulletRow}>
                        <Icon name="help-circle-outline" size={14} color={colors.blue} />
                        <Text style={local.bullet}>{q}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {m.structured?.matched_articles?.length ? (
                  <View style={local.structBlock}>
                    <Text style={shared.formEyebrow}>KNOWLEDGE BASE REFERENCES</Text>
                    <View style={{ gap: 6 }}>
                      {m.structured.matched_articles.map((a) => (
                        <View key={a.id} style={local.refBox}>
                          <Text style={local.refTitle}>{a.title}</Text>
                          <Text style={local.refBody}>{a.summary}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {m.structured?.matched_cases?.length ? (
                  <View style={local.structBlock}>
                    <Text style={shared.formEyebrow}>SIMILAR HISTORICAL CASES</Text>
                    <View style={{ gap: 6 }}>
                      {m.structured.matched_cases.map((hc) => (
                        <View key={hc.id} style={local.refBox}>
                          <Text style={local.refTitle}>{hc.equipment_type} · {hc.diagnosis}</Text>
                          <Text style={local.refBody}>{hc.resolution}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </Card>
            </View>
          );
        })}
      </View>

      <Card>
        <Field
          label="FOLLOW-UP QUESTION"
          value={messageInput}
          onChangeText={setMessageInput}
          placeholder="Ask for clarification, safe checks, or escalation guidance..."
        />
        <View style={local.composerFooter}>
          <Text style={local.advisoryNote}>
            Advisory guidance only — certified technicians confirm final diagnosis.
          </Text>
          <Button
            label={busy ? "Thinking..." : "Send Message"}
            icon="send"
            small
            onPress={sendFollowUp}
            disabled={busy || messageInput.trim().length < 2}
          />
        </View>
      </Card>
    </View>
  ) : null;

  if (isDesktop) {
    return (
      <View style={local.page}>
        <View style={local.desktopSplit}>
          {/* Left Consultations Rail */}
          <Card style={local.historyRail}>
            <View style={local.railHeader}>
              <View style={{ flex: 1 }}>
                <Text style={shared.eyebrow}>AI TRIAGE</Text>
                <Text style={local.railTitle}>Consultations</Text>
              </View>
              <Button
                label="New"
                icon="plus"
                small
                onPress={() => {
                  setCreating(true);
                  setActiveConv(null);
                }}
              />
            </View>

            <View style={local.engineBadgeRow}>
              <View style={[local.engineDot, { backgroundColor: isFallbackMode ? colors.yellow : colors.green }]} />
              <Text style={local.engineText}>{formatProviderLabel(providerMode)}</Text>
            </View>

            <ScrollView style={{ maxHeight: 560 }} showsVerticalScrollIndicator={false}>
              {busy && conversations.length === 0 ? (
                <Loading label="Loading chats..." />
              ) : conversations.length === 0 ? (
                <EmptyState
                  icon="robot-outline"
                  title="No chats yet"
                  copy="Start a consultation to troubleshoot equipment."
                />
              ) : (
                <View style={{ gap: 6 }}>
                  {conversations.map((c) => {
                    const selected = !creating && activeConv?.id === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => openConversation(c)}
                        style={({ hovered }: any) => [
                          local.convItem,
                          selected && local.convItemActive,
                          hovered && !selected && local.convItemHover,
                        ]}
                      >
                        <Text style={[local.convTitle, selected && { color: colors.orangeText }]} numberOfLines={1}>
                          {c.title}
                        </Text>
                        <Text style={local.convSub} numberOfLines={1}>
                          {c.equipment_label || c.category_id || "General"}
                          {c.linked_case_id ? " · Linked case" : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </Card>

          {/* Right Main Workspace */}
          <View style={local.mainPane}>
            {creating ? (
              newConsultationPane
            ) : activeConv ? (
              threadPane
            ) : (
              <Card style={{ paddingVertical: 40 }}>
                <EmptyState
                  icon="robot-outline"
                  title="Select or Start an AI Consultation"
                  copy="Ask equipment-aware questions grounded in ServiceVault's Knowledge Base, safety advisories, and historical repair cases."
                  action={
                    <Button
                      label="Start New AI Consultation"
                      icon="plus"
                      onPress={() => setCreating(true)}
                    />
                  }
                />
              </Card>
            )}
          </View>
        </View>
      </View>
    );
  }

  // Mobile / Tablet View
  if (creating) return newConsultationPane;
  if (activeConv) return threadPane;

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1 }}>
          <Text style={shared.eyebrow}>INTELLIGENT TRIAGE</Text>
          <Text style={local.threadTitle}>ServiceVault AI Assistant</Text>
        </View>
        <Button label="New Chat" icon="plus" small onPress={() => setCreating(true)} />
      </View>

      {error ? <ErrorBanner message={error} /> : null}
      {engineNotice}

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
              {({ hovered }: any) => (
                <Card style={hovered ? local.cardHover : undefined}>
                  <View style={local.msgHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.convTitle}>{c.title}</Text>
                      <Text style={local.convSub}>
                        {c.equipment_label || c.category_id || "General"} {c.linked_case_id ? "· Linked to case" : ""}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={18} color={colors.muted} />
                  </View>
                </Card>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  const webPointer = Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {};
  return {
    page: { gap: 16 },
    stack: { gap: 14 },
    desktopSplit: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 18 },
    historyRail: { width: 310, gap: 12, padding: 14 },
    railHeader: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, gap: 8 },
    railTitle: { color: colors.text, fontSize: 16, fontWeight: "900" as const },
    engineBadgeRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 7,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    engineDot: { width: 7, height: 7, borderRadius: 4 },
    engineText: { color: colors.soft, fontSize: 11, fontWeight: "700" as const },
    convItem: {
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: "transparent",
      backgroundColor: colors.panel2,
      ...webPointer,
    },
    convItemActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orangeBorder },
    convItemHover: { backgroundColor: colors.surfaceHover, borderColor: colors.border },
    mainPane: { flex: 1, minWidth: 0 },
    toolbarCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 12,
      backgroundColor: colors.panel,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    threadHeader: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const, flexWrap: "wrap" as const, gap: 12 },
    threadTitle: { color: colors.text, fontSize: 18, fontWeight: "900" as const },
    link: { color: colors.orange, fontSize: 12, fontWeight: "800" as const },
    messageWrap: { width: "100%" as const, alignItems: "flex-start" as const },
    messageWrapUser: { alignItems: "flex-end" as const },
    messageCard: { width: "100%" as const, maxWidth: 820 },
    userBubble: { maxWidth: 640 },
    msgHeader: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const, gap: 8 },
    cardHover: { borderColor: colors.orangeBorder },
    modeChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.greenSoft,
      borderWidth: 1,
      borderColor: colors.greenBorder,
    },
    modeChipFallback: {
      backgroundColor: colors.yellowSoft,
      borderColor: colors.yellowBorder,
    },
    modeBadge: { color: colors.soft, fontSize: 9, fontWeight: "800" as const, letterSpacing: 0.4 },
    msgText: { color: colors.text, fontSize: 14, lineHeight: 21, marginTop: 10 },
    structBlock: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.borderSubtle, gap: 6 },
    bulletRow: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 6 },
    stepNum: { color: colors.orange, fontSize: 12, fontWeight: "800" as const, width: 16 },
    bullet: { color: colors.soft, fontSize: 13, lineHeight: 19, flex: 1 },
    refBox: {
      padding: 10,
      borderRadius: 10,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      gap: 2,
    },
    refTitle: { color: colors.text, fontSize: 12, fontWeight: "800" as const },
    refBody: { color: colors.muted, fontSize: 12, lineHeight: 17 },
    composerFooter: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      flexWrap: "wrap" as const,
      gap: 10,
    },
    advisoryNote: { color: colors.muted, fontSize: 11, flex: 1 },
    convTitle: { color: colors.text, fontSize: 13, fontWeight: "800" as const },
    convSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  };
}
