import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/servicevault";
import type { EquipmentCategory, EquipmentItem, ServiceCaseItem, User } from "@/src/types";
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
  statusColor,
  styles,
} from "@/src/components";

const STATUS_FILTERS = ["ALL", "OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS", "PENDING_REVIEW", "RESOLVED", "CLOSED"];

export function CasesScreen({
  user,
  categories,
  initialCaseId,
  initialCreateEquipment,
  onClearInitial,
  onRunDiagnosisForCase,
  onAskAssistantForCase,
}: {
  user: User;
  categories: EquipmentCategory[];
  initialCaseId?: string | null;
  initialCreateEquipment?: EquipmentItem | null;
  onClearInitial: () => void;
  onRunDiagnosisForCase: (sc: ServiceCaseItem) => void;
  onAskAssistantForCase: (sc: ServiceCaseItem) => void;
}) {
  const [cases, setCases] = useState<ServiceCaseItem[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [technicians, setTechnicians] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selected, setSelected] = useState<ServiceCaseItem | null>(null);
  const [creating, setCreating] = useState(Boolean(initialCreateEquipment));

  // New Service Request state
  const [reqEquipmentId, setReqEquipmentId] = useState(initialCreateEquipment?.id || "");
  const [reqPriority, setReqPriority] = useState("MEDIUM");
  const [reqDescription, setReqDescription] = useState("");

  // Technician work forms
  const [findingText, setFindingText] = useState("");
  const [findingSeverity, setFindingSeverity] = useState("INFO");
  const [repairActionText, setRepairActionText] = useState("");
  const [repairParts, setRepairParts] = useState("");
  const [repairMinutes, setRepairMinutes] = useState("20");

  // Resolution form
  const [actualDiagnosis, setActualDiagnosis] = useState("");
  const [repairPerformed, setRepairPerformed] = useState("");
  const [partsUsed, setPartsUsed] = useState("");
  const [resolutionMinutes, setResolutionMinutes] = useState("30");
  const [outcome, setOutcome] = useState<"resolved" | "unresolved">("resolved");

  // Senior review form
  const [reviewNote, setReviewNote] = useState("");
  const [publishKb, setPublishKb] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadAll();
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    if (initialCaseId) {
      openDetail(initialCaseId);
      onClearInitial();
    }
  }, [initialCaseId]);

  useEffect(() => {
    if (initialCreateEquipment) {
      setReqEquipmentId(initialCreateEquipment.id);
      setCreating(true);
      onClearInitial();
    }
  }, [initialCreateEquipment]);

  async function loadAll() {
    setBusy(true);
    setError("");
    try {
      const res = await api.casesList({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        category_id: categoryFilter || undefined,
      });
      setCases(res.items || []);

      if (user.role === "customer" || user.role === "manager") {
        const eqRes = await api.equipmentList();
        setEquipment(eqRes.items || []);
        if (!reqEquipmentId && eqRes.items?.length) {
          setReqEquipmentId(eqRes.items[0].id);
        }
      }
      if (user.role === "manager" || user.role === "senior") {
        const techRes = await api.adminTechnicians();
        setTechnicians(techRes.items || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openDetail(id: string) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.caseDetail(id);
      setSelected(res.case);
      setActualDiagnosis(res.case.actual_diagnosis || "");
      setRepairPerformed(res.case.repair_performed || "");
      setPartsUsed(res.case.parts_used || "");
      setCreating(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitServiceRequest() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.createServiceRequest({
        equipment_id: reqEquipmentId,
        priority: reqPriority,
        problem_description: reqDescription.trim(),
      });
      setReqDescription("");
      setCreating(false);
      setSuccess(res.message);
      setSelected(res.case);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function assignTechnician(techId: string) {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.assignCase(selected.id, techId);
      setSelected(res.case);
      setSuccess(res.message);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(nextStatus: string) {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.updateCaseStatus(selected.id, nextStatus);
      setSelected(res.case);
      setSuccess(res.message);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitFinding() {
    if (!selected || !findingText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.addCaseFinding(selected.id, findingText.trim(), findingSeverity);
      setSelected(res.case);
      setFindingText("");
      setSuccess(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitRepairAction() {
    if (!selected || !repairActionText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.addRepairAction(selected.id, {
        action_taken: repairActionText.trim(),
        parts_replaced: repairParts.trim() || undefined,
        duration_minutes: Number(repairMinutes) || undefined,
      });
      setSelected(res.case);
      setRepairActionText("");
      setRepairParts("");
      setSuccess(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitResolution() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.resolveCase(selected.id, {
        actual_diagnosis: actualDiagnosis.trim(),
        repair_performed: repairPerformed.trim(),
        parts_used: partsUsed.trim() || undefined,
        resolution_minutes: Number(resolutionMinutes) || 0,
        outcome,
      });
      setSelected(res.case);
      setSuccess(res.message);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(action: "approve" | "reject") {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.reviewCase(selected.id, action, reviewNote.trim());
      setSelected(res.case);
      setReviewNote("");
      setSuccess(res.message);
      await loadAll();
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
          title="Request service"
          copy="Select registered equipment and describe the symptoms."
          onBack={() => setCreating(false)}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <Card>
          <Text style={styles.formEyebrow}>SELECT EQUIPMENT</Text>
          {equipment.length === 0 ? (
            <EmptyState
              icon="devices"
              title="No equipment registered"
              copy="Register equipment on the Equipment tab first before submitting a service request."
            />
          ) : (
            <View style={{ gap: 8, marginBottom: 16 }}>
              {equipment.map((eq) => (
                <Pressable
                  key={eq.id}
                  onPress={() => setReqEquipmentId(eq.id)}
                  style={[local.selectCard, reqEquipmentId === eq.id && local.selectCardActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={local.itemTitle}>{eq.brand} {eq.equipment_type}</Text>
                    <Text style={local.sub}>{eq.category_name} · {eq.model || "No model"}</Text>
                  </View>
                  <Icon
                    name={reqEquipmentId === eq.id ? "check-circle" : "circle-outline"}
                    color={reqEquipmentId === eq.id ? C.orange : C.muted}
                    size={20}
                  />
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.formEyebrow}>PRIORITY</Text>
          <View style={[styles.chipWrap, { marginBottom: 14 }]}>
            {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => (
              <Chip key={p} label={p} active={reqPriority === p} onPress={() => setReqPriority(p)} />
            ))}
          </View>

          <Field
            label="SYMPTOMS & PROBLEM DESCRIPTION *"
            value={reqDescription}
            onChangeText={setReqDescription}
            multiline
            placeholder="Describe what happens, when it started, any sounds, leaks, or error codes..."
          />
        </Card>

        <Button
          label={busy ? "Submitting..." : "Submit Service Request"}
          icon="send"
          onPress={submitServiceRequest}
          disabled={busy || !reqEquipmentId || reqDescription.trim().length < 8}
        />
      </View>
    );
  }

  if (selected) {
    const canWork =
      user.role !== "customer" &&
      !["RESOLVED", "CLOSED"].includes(selected.status) &&
      (user.role !== "technician" || selected.technician_id === user.id);
    const canAssign = user.role === "manager" && !["RESOLVED", "CLOSED"].includes(selected.status);
    const canReview = (user.role === "senior" || user.role === "manager") && selected.status === "PENDING_REVIEW";
    const canClose =
      selected.status === "RESOLVED" &&
      (user.role === "manager" || user.role === "senior" || selected.customer_id === user.id);

    return (
      <View style={styles.rowGap}>
        <BackTitle
          title={`${selected.case_number} · ${selected.equipment_type}`}
          copy={`${selected.brand} ${selected.model} · ${selected.category_name}`}
          onBack={() => setSelected(null)}
        />
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        <Card accent>
          <View style={local.rowBetween}>
            <Status label={selected.status} color={statusColor(selected.status)} />
            <Status label={`${selected.priority} PRIORITY`} color={statusColor(selected.priority)} />
          </View>
          <Text style={[local.itemTitle, { marginTop: 12 }]}>Reported Symptoms & Problem</Text>
          <Text style={local.body}>{selected.problem_description}</Text>

          {selected.symptom_labels?.length ? (
            <View style={[styles.chipWrap, { marginTop: 10 }]}>
              {selected.symptom_labels.map((lbl) => (
                <Chip key={lbl} label={lbl} active />
              ))}
            </View>
          ) : null}

          <View style={local.metaBox}>
            <Text style={local.metaText}>Customer: {selected.customer_name || "Field Direct"}</Text>
            <Text style={local.metaText}>
              Assigned Technician: {selected.technician_name || selected.technician || "Unassigned"}
            </Text>
            {selected.actual_diagnosis ? (
              <Text style={local.metaText}>Diagnosis: {selected.actual_diagnosis}</Text>
            ) : null}
            {selected.repair_performed ? (
              <Text style={local.metaText}>Resolution: {selected.repair_performed}</Text>
            ) : null}
            {selected.parts_used ? (
              <Text style={local.metaText}>Parts Used: {selected.parts_used}</Text>
            ) : null}
            {selected.review_note ? (
              <Text style={local.metaText}>Senior Review Note: {selected.review_note}</Text>
            ) : null}
          </View>
        </Card>

        {/* Quick AI & Diagnosis Shortcuts */}
        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button
              label="Ask AI About Case"
              icon="robot-outline"
              secondary
              onPress={() => onAskAssistantForCase(selected)}
            />
          </View>
          {canWork && (
            <View style={{ flex: 1 }}>
              <Button
                label="Guided Diagnosis"
                icon="stethoscope"
                onPress={() => onRunDiagnosisForCase(selected)}
              />
            </View>
          )}
        </View>

        {/* Manager Assignment */}
        {canAssign && (
          <Card>
            <Text style={styles.formEyebrow}>ASSIGN TECHNICIAN (MANAGER)</Text>
            {technicians.length === 0 ? (
              <Text style={local.sub}>No active technicians available.</Text>
            ) : (
              <View style={styles.chipWrap}>
                {technicians.map((t) => (
                  <Chip
                    key={t.id}
                    label={`${t.name} (${t.role === "senior" ? "Senior" : "Tech"})`}
                    active={selected.technician_id === t.id}
                    onPress={() => assignTechnician(t.id)}
                  />
                ))}
              </View>
            )}
          </Card>
        )}

        {/* Valid Workflow Transitions */}
        {canWork && (
          <Card>
            <Text style={styles.formEyebrow}>WORKFLOW STATUS ACTIONS</Text>
            <View style={styles.chipWrap}>
              {selected.status === "ASSIGNED" && (
                <Button label="Start Work (IN_PROGRESS)" icon="play-outline" small onPress={() => changeStatus("IN_PROGRESS")} />
              )}
              {selected.status === "IN_PROGRESS" && (
                <Button label="Waiting for Parts" icon="package-variant" secondary small onPress={() => changeStatus("WAITING_FOR_PARTS")} />
              )}
              {selected.status === "WAITING_FOR_PARTS" && (
                <Button label="Resume Work" icon="play-outline" small onPress={() => changeStatus("IN_PROGRESS")} />
              )}
            </View>
          </Card>
        )}

        {canClose && (
          <Button label="Confirm & Close Resolved Case" icon="check-all" onPress={() => changeStatus("CLOSED")} />
        )}

        {/* Technician Findings & Repair Actions */}
        {canWork && (
          <>
            <Card>
              <Text style={styles.formEyebrow}>RECORD FIELD FINDING</Text>
              <View style={[styles.chipWrap, { marginBottom: 10 }]}>
                {["INFO", "WARNING", "CRITICAL"].map((sev) => (
                  <Chip key={sev} label={sev} active={findingSeverity === sev} onPress={() => setFindingSeverity(sev)} />
                ))}
              </View>
              <Field
                label="INSPECTION FINDING"
                value={findingText}
                onChangeText={setFindingText}
                placeholder="e.g. Measured run capacitor at 18uF (rated 35uF)"
              />
              <Button label="Add Finding" icon="note-plus-outline" small onPress={submitFinding} disabled={busy || !findingText.trim()} />
            </Card>

            <Card>
              <Text style={styles.formEyebrow}>LOG TROUBLESHOOTING / REPAIR ACTION</Text>
              <Field
                label="ACTION PERFORMED"
                value={repairActionText}
                onChangeText={setRepairActionText}
                placeholder="e.g. Replaced dual run capacitor and cleaned condenser fins"
              />
              <Field label="PARTS REPLACED (OPTIONAL)" value={repairParts} onChangeText={setRepairParts} placeholder="e.g. 35/5 MFD Capacitor" />
              <Field label="DURATION (MINUTES)" value={repairMinutes} onChangeText={setRepairMinutes} keyboardType="numeric" />
              <Button label="Log Repair Action" icon="wrench-check-outline" small onPress={submitRepairAction} disabled={busy || !repairActionText.trim()} />
            </Card>

            <Card>
              <Text style={styles.formEyebrow}>SUBMIT FINAL RESOLUTION</Text>
              <Field
                label="CONFIRMED DIAGNOSIS *"
                value={actualDiagnosis}
                onChangeText={setActualDiagnosis}
                placeholder="Confirmed root cause"
              />
              <Field
                label="REPAIR SUMMARY *"
                value={repairPerformed}
                onChangeText={setRepairPerformed}
                multiline
                placeholder="Complete summary of repair and verification tests"
              />
              <Field label="PARTS USED" value={partsUsed} onChangeText={setPartsUsed} placeholder="List parts consumed" />
              <Field label="TOTAL RESOLUTION MINUTES" value={resolutionMinutes} onChangeText={setResolutionMinutes} keyboardType="numeric" />
              <View style={[styles.chipWrap, { marginBottom: 14 }]}>
                <Chip label="Resolved (Submit for Senior Review)" active={outcome === "resolved"} onPress={() => setOutcome("resolved")} />
                <Chip label="Unresolved / Needs Parts" active={outcome === "unresolved"} onPress={() => setOutcome("unresolved")} />
              </View>
              <Button
                label={busy ? "Submitting..." : "Submit Resolution"}
                icon="check-decagram-outline"
                onPress={submitResolution}
                disabled={busy || !actualDiagnosis.trim() || !repairPerformed.trim()}
              />
            </Card>
          </>
        )}

        {/* Senior Technician Review */}
        {canReview && (
          <Card accent>
            <Text style={styles.formEyebrow}>SENIOR TECHNICIAN REVIEW</Text>
            <Field
              label="REVIEW NOTE (REQUIRED TO REQUEST CHANGES)"
              value={reviewNote}
              onChangeText={setReviewNote}
              multiline
              placeholder="Feedback, verification comments, or follow-up instructions..."
            />
            <Pressable onPress={() => setPublishKb(!publishKb)} style={local.kbCheckRow}>
              <Icon name={publishKb ? "checkbox-marked" : "checkbox-blank-outline"} color={C.orange} size={20} />
              <Text style={local.metaText}>Publish verified resolution to Knowledge Base on approval</Text>
            </Pressable>
            <View style={local.actionRow}>
              <View style={{ flex: 1 }}>
                <Button label="Approve & Resolve" icon="check" onPress={() => submitReview("approve")} disabled={busy} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Request Changes"
                  icon="alert-outline"
                  danger
                  onPress={() => submitReview("reject")}
                  disabled={busy || !reviewNote.trim()}
                />
              </View>
            </View>
          </Card>
        )}

        {/* Findings, Repairs & Audit History */}
        {(selected.findings || []).length > 0 && (
          <Card>
            <Text style={styles.formEyebrow}>FIELD FINDINGS ({selected.findings!.length})</Text>
            {selected.findings!.map((f) => (
              <View key={f.id} style={local.timelineRow}>
                <Status label={f.severity} color={statusColor(f.severity)} />
                <Text style={local.body}>{f.finding}</Text>
                <Text style={local.sub}>{f.author_name || "Technician"}</Text>
              </View>
            ))}
          </Card>
        )}

        {(selected.repair_actions || []).length > 0 && (
          <Card>
            <Text style={styles.formEyebrow}>REPAIR ACTIONS ({selected.repair_actions!.length})</Text>
            {selected.repair_actions!.map((a) => (
              <View key={a.id} style={local.timelineRow}>
                <Text style={local.itemTitle}>{a.action_taken}</Text>
                {a.parts_replaced ? <Text style={local.sub}>Parts: {a.parts_replaced}</Text> : null}
                <Text style={local.sub}>
                  {a.technician_name || "Technician"} {a.duration_minutes ? `· ${a.duration_minutes} min` : ""}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {(selected.history || []).length > 0 && (
          <Card>
            <Text style={styles.formEyebrow}>CASE AUDIT HISTORY</Text>
            {selected.history!.map((h) => (
              <View key={h.id} style={local.timelineRow}>
                <Text style={local.itemTitle}>
                  {h.event_type} {h.to_status ? `(${h.from_status ? `${h.from_status} → ` : ""}${h.to_status})` : ""}
                </Text>
                {h.note ? <Text style={local.body}>{h.note}</Text> : null}
                <Text style={local.sub}>{h.actor_name || "System"}</Text>
              </View>
            ))}
          </Card>
        )}
      </View>
    );
  }

  return (
    <View style={styles.rowGap}>
      <SectionTitle
        eyebrow="SERVICE OPERATIONS"
        title={user.role === "customer" ? "Your Service Requests" : "Service Cases"}
        action={
          (user.role === "customer" || user.role === "manager") ? (
            <Button label="New Request" icon="plus" small onPress={() => setCreating(true)} />
          ) : undefined
        }
      />

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <View style={styles.chipWrap}>
        {STATUS_FILTERS.map((st) => (
          <Chip key={st} label={st} active={statusFilter === st} onPress={() => setStatusFilter(st)} />
        ))}
      </View>

      <View style={styles.chipWrap}>
        <Chip label="All Categories" active={categoryFilter === ""} onPress={() => setCategoryFilter("")} />
        {categories.slice(0, 6).map((cat) => (
          <Chip key={cat.id} label={cat.name} active={categoryFilter === cat.id} onPress={() => setCategoryFilter(cat.id)} />
        ))}
      </View>

      {busy && cases.length === 0 ? (
        <Loading label="Loading service cases..." />
      ) : cases.length === 0 ? (
        <Card>
          <EmptyState
            icon="clipboard-text-outline"
            title="No matching service cases"
            copy={
              user.role === "customer"
                ? "Submit a service request for your equipment to get started."
                : "No cases match the selected filter."
            }
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {cases.map((c) => (
            <Pressable key={c.id} onPress={() => openDetail(c.id)}>
              <Card>
                <View style={local.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.itemTitle}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                    <Text style={local.sub}>
                      {c.category_name} {c.technician_name ? `· Tech: ${c.technician_name}` : "· Unassigned"}
                    </Text>
                    <Text style={local.body} numberOfLines={2}>{c.problem_description}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <Status label={c.status} color={statusColor(c.status)} />
                    <Status label={c.priority} color={statusColor(c.priority)} />
                  </View>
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
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  actionRow: { flexDirection: "row", gap: 10 },
  itemTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  sub: { color: C.muted, fontSize: 12, marginTop: 3 },
  body: { color: C.soft, fontSize: 13, lineHeight: 19, marginTop: 6 },
  metaBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(249,115,22,0.22)", gap: 4 },
  metaText: { color: C.soft, fontSize: 12, lineHeight: 17 },
  selectCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
  },
  selectCardActive: { backgroundColor: C.orangeSoft, borderColor: C.orange },
  kbCheckRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  timelineRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#232B35", gap: 3 },
});
