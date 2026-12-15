import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { api } from "@/src/servicevault";
import type { EquipmentCategory, EquipmentItem, ServiceCaseItem, User } from "@/src/types";
import {
  BackTitle,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  Field,
  Icon,
  InlineConfirm,
  LifecyclePipeline,
  Loading,
  SearchInput,
  Status,
  SuccessBanner,
  statusColor,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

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
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const isTablet = width >= 700;

  const [cases, setCases] = useState<ServiceCaseItem[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [technicians, setTechnicians] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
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

  // Senior review & confirmation state
  const [reviewNote, setReviewNote] = useState("");
  const [publishKb, setPublishKb] = useState(true);
  const [confirmReject, setConfirmReject] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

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
    setConfirmReject(false);
    setConfirmClose(false);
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
      setConfirmClose(false);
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
      setConfirmReject(false);
      setSuccess(res.message);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) =>
      [
        c.case_number,
        c.equipment_type,
        c.brand,
        c.model,
        c.category_name,
        c.customer_name,
        c.technician_name,
        c.problem_description,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [cases, searchQuery]);

  if (creating) {
    const selectedEq = equipment.find((e) => e.id === reqEquipmentId);
    return (
      <View style={local.page}>
        <BackTitle
          title="New Service Request"
          copy="Select registered equipment, set urgency priority, and describe symptoms."
          onBack={() => setCreating(false)}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <View style={isDesktop ? local.splitGrid : local.stack}>
          <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
            <Card>
              <Text style={shared.formEyebrow}>1. SELECT EQUIPMENT</Text>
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
                        <Text style={local.sub}>
                          {eq.category_name} · {eq.model || "No model"} {eq.location ? `· ${eq.location}` : ""}
                        </Text>
                      </View>
                      <Icon
                        name={reqEquipmentId === eq.id ? "check-circle" : "circle-outline"}
                        color={reqEquipmentId === eq.id ? colors.orange : colors.muted}
                        size={20}
                      />
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={shared.formEyebrow}>2. PRIORITY LEVEL</Text>
              <View style={[shared.chipWrap, { marginBottom: 14 }]}>
                {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => (
                  <Chip key={p} label={p} active={reqPriority === p} onPress={() => setReqPriority(p)} />
                ))}
              </View>

              <Field
                label="3. SYMPTOMS & PROBLEM DESCRIPTION *"
                value={reqDescription}
                onChangeText={setReqDescription}
                multiline
                placeholder="Describe what happens, when it started, any sounds, leaks, or error codes..."
              />
            </Card>
          </View>

          <View style={isDesktop ? { flex: 4, gap: 16 } : local.stack}>
            <Card accent>
              <Text style={shared.formEyebrow}>REQUEST SUMMARY</Text>
              <Text style={local.itemTitle}>
                {selectedEq ? `${selectedEq.brand} ${selectedEq.equipment_type}` : "No equipment selected"}
              </Text>
              <Text style={local.sub}>{selectedEq?.category_name || "Select equipment from list"}</Text>
              <View style={{ marginTop: 10 }}>
                <Status label={`${reqPriority} PRIORITY`} color={statusColor(reqPriority, colors)} />
              </View>
              <View style={{ marginTop: 16, gap: 8 }}>
                <Button
                  label={busy ? "Submitting..." : "Submit Service Request"}
                  icon="send"
                  onPress={submitServiceRequest}
                  disabled={busy || !reqEquipmentId || reqDescription.trim().length < 8}
                />
                <Button label="Cancel" secondary onPress={() => setCreating(false)} disabled={busy} />
              </View>
            </Card>
          </View>
        </View>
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
      <View style={local.page}>
        <BackTitle
          title={`${selected.case_number} · ${selected.equipment_type}`}
          copy={`${selected.brand} ${selected.model} · ${selected.category_name}`}
          onBack={() => setSelected(null)}
        />
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        <View style={isDesktop ? local.splitGrid : local.stack}>
          {/* Left Main Case Workspace */}
          <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
            <Card accent>
              <View style={local.rowBetween}>
                <Status label={selected.status} color={statusColor(selected.status, colors)} />
                <Status label={`${selected.priority} PRIORITY`} color={statusColor(selected.priority, colors)} />
              </View>

              <LifecyclePipeline status={selected.status} includeClosed />

              <Text style={[local.itemTitle, { marginTop: 14 }]}>Reported Symptoms & Problem</Text>
              <Text style={local.body}>{selected.problem_description}</Text>

              {selected.symptom_labels?.length ? (
                <View style={[shared.chipWrap, { marginTop: 12 }]}>
                  {selected.symptom_labels.map((lbl) => (
                    <Chip key={lbl} label={lbl} active />
                  ))}
                </View>
              ) : null}

              {(selected.actual_diagnosis || selected.repair_performed || selected.parts_used || selected.review_note) && (
                <View style={local.metaBox}>
                  {selected.actual_diagnosis ? (
                    <Text style={local.metaText}>Confirmed Diagnosis: {selected.actual_diagnosis}</Text>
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
              )}
            </Card>

            {/* Senior Technician Review */}
            {canReview && (
              <Card accent>
                <Text style={shared.formEyebrow}>SENIOR TECHNICIAN VERIFICATION</Text>
                <Field
                  label="REVIEW NOTE (REQUIRED TO REQUEST CHANGES)"
                  value={reviewNote}
                  onChangeText={setReviewNote}
                  multiline
                  placeholder="Feedback, verification comments, or follow-up instructions..."
                />
                <Pressable onPress={() => setPublishKb(!publishKb)} style={local.kbCheckRow}>
                  <Icon name={publishKb ? "checkbox-marked" : "checkbox-blank-outline"} color={colors.orange} size={20} />
                  <Text style={local.metaText}>Publish verified resolution to Knowledge Base on approval</Text>
                </Pressable>

                {confirmReject ? (
                  <InlineConfirm
                    message="Return this case to the technician for rework?"
                    confirmLabel="Confirm Request Changes"
                    busy={busy}
                    onConfirm={() => submitReview("reject")}
                    onCancel={() => setConfirmReject(false)}
                  />
                ) : (
                  <View style={local.actionRow}>
                    <View style={{ flex: 1 }}>
                      <Button label="Approve & Resolve" icon="check" onPress={() => submitReview("approve")} disabled={busy} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        label="Request Changes"
                        icon="alert-outline"
                        danger
                        onPress={() => setConfirmReject(true)}
                        disabled={busy || !reviewNote.trim()}
                      />
                    </View>
                  </View>
                )}
              </Card>
            )}

            {/* Technician Findings & Repair Actions */}
            {canWork && (
              <>
                <View style={isTablet ? local.twoColGrid : local.stack}>
                  <Card style={isTablet ? { flex: 1 } : undefined}>
                    <Text style={shared.formEyebrow}>RECORD FIELD FINDING</Text>
                    <View style={[shared.chipWrap, { marginBottom: 10 }]}>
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

                  <Card style={isTablet ? { flex: 1 } : undefined}>
                    <Text style={shared.formEyebrow}>LOG REPAIR ACTION</Text>
                    <Field
                      label="ACTION PERFORMED"
                      value={repairActionText}
                      onChangeText={setRepairActionText}
                      placeholder="e.g. Replaced dual run capacitor"
                    />
                    <Field label="PARTS REPLACED" value={repairParts} onChangeText={setRepairParts} placeholder="e.g. 35/5 MFD Capacitor" />
                    <Field label="DURATION (MIN)" value={repairMinutes} onChangeText={setRepairMinutes} keyboardType="numeric" />
                    <Button label="Log Repair Action" icon="wrench-check-outline" small onPress={submitRepairAction} disabled={busy || !repairActionText.trim()} />
                  </Card>
                </View>

                <Card>
                  <Text style={shared.formEyebrow}>SUBMIT FINAL RESOLUTION</Text>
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
                  <View style={isTablet ? local.twoColGrid : undefined}>
                    <View style={isTablet ? { flex: 1 } : undefined}>
                      <Field label="PARTS USED" value={partsUsed} onChangeText={setPartsUsed} placeholder="List parts consumed" />
                    </View>
                    <View style={isTablet ? { flex: 1 } : undefined}>
                      <Field label="TOTAL RESOLUTION MINUTES" value={resolutionMinutes} onChangeText={setResolutionMinutes} keyboardType="numeric" />
                    </View>
                  </View>
                  <View style={[shared.chipWrap, { marginBottom: 14 }]}>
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

            {/* Recorded Findings & Repairs */}
            {(selected.findings || []).length > 0 && (
              <Card>
                <Text style={shared.formEyebrow}>FIELD FINDINGS ({selected.findings!.length})</Text>
                {selected.findings!.map((f, idx) => (
                  <View key={f.id} style={[local.timelineRow, idx === 0 && { borderTopWidth: 0 }]}>
                    <Status label={f.severity} color={statusColor(f.severity, colors)} />
                    <Text style={local.body}>{f.finding}</Text>
                    <Text style={local.sub}>{f.author_name || "Technician"}</Text>
                  </View>
                ))}
              </Card>
            )}

            {(selected.repair_actions || []).length > 0 && (
              <Card>
                <Text style={shared.formEyebrow}>REPAIR ACTIONS ({selected.repair_actions!.length})</Text>
                {selected.repair_actions!.map((a, idx) => (
                  <View key={a.id} style={[local.timelineRow, idx === 0 && { borderTopWidth: 0 }]}>
                    <Text style={local.itemTitle}>{a.action_taken}</Text>
                    {a.parts_replaced ? <Text style={local.sub}>Parts: {a.parts_replaced}</Text> : null}
                    <Text style={local.sub}>
                      {a.technician_name || "Technician"} {a.duration_minutes ? `· ${a.duration_minutes} min` : ""}
                    </Text>
                  </View>
                ))}
              </Card>
            )}
          </View>

          {/* Right Context Rail */}
          <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
            <Card>
              <Text style={shared.formEyebrow}>DIAGNOSTIC & AI TOOLS</Text>
              <View style={{ gap: 8 }}>
                <Button
                  label="Ask AI About Case"
                  icon="robot-outline"
                  secondary
                  onPress={() => onAskAssistantForCase(selected)}
                />
                {canWork && (
                  <Button
                    label="Launch Guided Diagnosis"
                    icon="stethoscope"
                    onPress={() => onRunDiagnosisForCase(selected)}
                  />
                )}
              </View>
            </Card>

            <Card>
              <Text style={shared.formEyebrow}>CASE CONTEXT</Text>
              <View style={local.specList}>
                <SpecRow label="Case Number" value={selected.case_number} />
                <SpecRow label="Customer" value={selected.customer_name || "Field Direct"} />
                <SpecRow label="Equipment" value={`${selected.brand} ${selected.equipment_type}`} />
                <SpecRow label="Model" value={selected.model || "N/A"} />
                <SpecRow label="Category" value={selected.category_name || selected.category_id} />
                <SpecRow label="Technician" value={selected.technician_name || selected.technician || "Unassigned"} />
              </View>
            </Card>

            {canAssign && (
              <Card>
                <Text style={shared.formEyebrow}>ASSIGN TECHNICIAN (MANAGER)</Text>
                {technicians.length === 0 ? (
                  <Text style={local.sub}>No active technicians available.</Text>
                ) : (
                  <View style={shared.chipWrap}>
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

            {canWork && ["ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS"].includes(selected.status) && (
              <Card>
                <Text style={shared.formEyebrow}>WORKFLOW STATUS ACTIONS</Text>
                <View style={shared.chipWrap}>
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
              <Card>
                <Text style={shared.formEyebrow}>FINAL SIGN-OFF</Text>
                {confirmClose ? (
                  <InlineConfirm
                    message="Close this resolved service case permanently?"
                    confirmLabel="Confirm & Close"
                    danger={false}
                    busy={busy}
                    onConfirm={() => changeStatus("CLOSED")}
                    onCancel={() => setConfirmClose(false)}
                  />
                ) : (
                  <Button label="Confirm & Close Resolved Case" icon="check-all" onPress={() => setConfirmClose(true)} />
                )}
              </Card>
            )}

            {(selected.history || []).length > 0 && (
              <Card>
                <Text style={shared.formEyebrow}>CASE AUDIT HISTORY</Text>
                {selected.history!.map((h, idx) => (
                  <View key={h.id} style={[local.timelineRow, idx === 0 && { borderTopWidth: 0 }]}>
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
        </View>
      </View>
    );
  }

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Text style={shared.eyebrow}>SERVICE OPERATIONS</Text>
          <Text style={local.title}>{user.role === "customer" ? "Your Service Requests" : "Service Cases Console"}</Text>
        </View>
        {(user.role === "customer" || user.role === "manager") && (
          <Button label="New Request" icon="plus" small onPress={() => setCreating(true)} />
        )}
      </View>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      {/* Search & Filters */}
      <Card>
        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by case #, equipment, brand, customer, technician, or symptom..."
        />
        <View style={[shared.chipWrap, { marginTop: 12 }]}>
          {STATUS_FILTERS.map((st) => (
            <Chip key={st} label={st} active={statusFilter === st} onPress={() => setStatusFilter(st)} />
          ))}
        </View>
        <View style={[shared.chipWrap, { marginTop: 10 }]}>
          <Chip label="All Categories" active={categoryFilter === ""} onPress={() => setCategoryFilter("")} />
          {categories.slice(0, 7).map((cat) => (
            <Chip key={cat.id} label={cat.name} active={categoryFilter === cat.id} onPress={() => setCategoryFilter(cat.id)} />
          ))}
        </View>
      </Card>

      {busy && cases.length === 0 ? (
        <Loading label="Loading service cases..." />
      ) : filteredCases.length === 0 ? (
        <Card>
          <EmptyState
            icon="clipboard-text-outline"
            title="No matching service cases"
            copy={
              user.role === "customer"
                ? "Submit a service request for your equipment to get started."
                : "No cases match the active filters."
            }
          />
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {isTablet && (
            <View style={local.tableHeader}>
              <Text style={[local.th, { flex: 1.1 }]}>CASE #</Text>
              <Text style={[local.th, { flex: 2 }]}>EQUIPMENT & SYMPTOMS</Text>
              <Text style={[local.th, { flex: 1.2 }]}>ASSIGNEE</Text>
              <Text style={[local.th, { flex: 0.9 }]}>PRIORITY</Text>
              <Text style={[local.th, { flex: 1.1 }]}>STATUS</Text>
            </View>
          )}
          {filteredCases.map((c, idx) => (
            <Pressable
              key={c.id}
              onPress={() => openDetail(c.id)}
              style={({ hovered }: any) => [
                local.tableRow,
                idx === 0 && !isTablet && { borderTopWidth: 0 },
                hovered && local.tableRowHover,
              ]}
            >
              {isTablet ? (
                <>
                  <View style={{ flex: 1.1, minWidth: 0 }}>
                    <Text style={local.itemTitle}>{c.case_number}</Text>
                    <Text style={local.sub} numberOfLines={1}>{c.category_name}</Text>
                  </View>
                  <View style={{ flex: 2, minWidth: 0 }}>
                    <Text style={local.itemTitle} numberOfLines={1}>{c.brand} {c.equipment_type}</Text>
                    <Text style={local.sub} numberOfLines={1}>{c.problem_description}</Text>
                  </View>
                  <View style={{ flex: 1.2, minWidth: 0 }}>
                    <Text style={local.metaText} numberOfLines={1}>
                      {c.technician_name || "Unassigned"}
                    </Text>
                    {c.customer_name ? (
                      <Text style={local.sub} numberOfLines={1}>Req: {c.customer_name}</Text>
                    ) : null}
                  </View>
                  <View style={{ flex: 0.9, alignItems: "flex-start" }}>
                    <Status label={c.priority} color={statusColor(c.priority, colors)} />
                  </View>
                  <View style={{ flex: 1.1, alignItems: "flex-start" }}>
                    <Status label={c.status} color={statusColor(c.status, colors)} />
                  </View>
                </>
              ) : (
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                      <Text style={local.sub}>
                        {c.category_name} {c.technician_name ? `· Tech: ${c.technician_name}` : "· Unassigned"}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Status label={c.status} color={statusColor(c.status, colors)} />
                      <Status label={c.priority} color={statusColor(c.priority, colors)} />
                    </View>
                  </View>
                  <Text style={local.body} numberOfLines={2}>{c.problem_description}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </Card>
      )}
    </View>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  const local = useThemedStyles(createLocalStyles);
  return (
    <View style={local.specRow}>
      <Text style={local.specLabel}>{label}</Text>
      <Text style={local.specValue}>{value}</Text>
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  const webPointer = Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {};
  return {
    page: { gap: 18 },
    stack: { gap: 16 },
    splitGrid: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 18 },
    twoColGrid: { flexDirection: "row" as const, gap: 14, alignItems: "stretch" as const },
    toolbarCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      flexWrap: "wrap" as const,
      gap: 12,
      backgroundColor: colors.panel,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
    },
    title: { color: colors.text, fontSize: 19, fontWeight: "900" as const, letterSpacing: -0.4 },
    rowBetween: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "flex-start" as const, gap: 10 },
    actionRow: { flexDirection: "row" as const, gap: 10 },
    itemTitle: { color: colors.text, fontSize: 14, fontWeight: "800" as const },
    sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
    body: { color: colors.soft, fontSize: 13, lineHeight: 19, marginTop: 6 },
    metaBox: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.orangeBorder, gap: 4 },
    metaText: { color: colors.soft, fontSize: 12, lineHeight: 17 },
    selectCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      ...webPointer,
    },
    selectCardActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
    kbCheckRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, marginBottom: 14 },
    timelineRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle, gap: 4, alignItems: "flex-start" as const },
    lifecycleRow: { flexDirection: "row" as const, gap: 6, marginTop: 14 },
    lifecycleStep: { flex: 1, gap: 4 },
    lifecycleBar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
    lifecycleLabel: { color: colors.subtle, fontSize: 9, fontWeight: "800" as const },
    specList: { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
    specRow: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      gap: 12,
    },
    specLabel: { color: colors.muted, fontSize: 12, fontWeight: "600" as const },
    specValue: { color: colors.text, fontSize: 12, fontWeight: "700" as const, textAlign: "right" as const, flex: 1 },
    tableHeader: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 16,
      paddingVertical: 11,
      backgroundColor: colors.tableHeaderBg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    th: { color: colors.muted, fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.8 },
    tableRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      gap: 12,
      ...webPointer,
    },
    tableRowHover: { backgroundColor: colors.surfaceHover },
  };
}
