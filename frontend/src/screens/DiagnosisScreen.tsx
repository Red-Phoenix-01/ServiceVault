import { useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { api } from "@/src/servicevault";
import type { DiagnosticPath, EquipmentCategory, ServiceCaseItem, Symptom, User } from "@/src/types";
import {
  BackTitle,
  Button,
  Card,
  Chip,
  ErrorBanner,
  Field,
  Icon,
  Metric,
  SectionTitle,
  Status,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

type Step = "new" | "symptoms" | "results" | "detail" | "resolution" | "success";

const DIAG_STEPS: { key: Step; label: string }[] = [
  { key: "new", label: "1. Intake" },
  { key: "symptoms", label: "2. Symptoms" },
  { key: "results", label: "3. Paths" },
  { key: "detail", label: "4. Inspect" },
  { key: "resolution", label: "5. Resolve" },
];

export function DiagnosisScreen({
  user,
  categories,
  linkedCase,
  onClearLinkedCase,
  onDone,
}: {
  user: User;
  categories: EquipmentCategory[];
  linkedCase?: ServiceCaseItem | null;
  onClearLinkedCase: () => void;
  onDone: (caseId?: string) => void;
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const isTablet = width >= 680;

  const [step, setStep] = useState<Step>("new");
  const [categoryId, setCategoryId] = useState(linkedCase?.category_id || "hvac");
  const [equipmentType, setEquipmentType] = useState(linkedCase?.equipment_type || "Split AC");
  const [brand, setBrand] = useState(linkedCase?.brand || "LG");
  const [model, setModel] = useState(linkedCase?.model || "LS-Q18");
  const [description, setDescription] = useState(
    linkedCase?.problem_description ||
      "Split AC starts normally but after around 10 minutes cooling decreases, compressor stops, and outdoor unit becomes very hot."
  );

  const [availableSymptoms, setAvailableSymptoms] = useState<Symptom[]>([]);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [manualSymptom, setManualSymptom] = useState("");
  const [ranked, setRanked] = useState<{
    recommended: DiagnosticPath | null;
    alternatives: DiagnosticPath[];
    method: string;
    diagnostic_coverage?: string;
    coverage_note?: string;
  } | null>(null);
  const [selected, setSelected] = useState<DiagnosticPath | null>(null);

  const [checkResults, setCheckResults] = useState<Record<string, { checked: boolean; result: string }>>({});
  const [actualDiagnosis, setActualDiagnosis] = useState("");
  const [repair, setRepair] = useState("");
  const [partsUsed, setPartsUsed] = useState("");
  const [outcome, setOutcome] = useState<"resolved" | "unresolved">("resolved");
  const [minutes, setMinutes] = useState("32");
  const [successData, setSuccessData] = useState<any>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (linkedCase) {
      setCategoryId(linkedCase.category_id || "hvac");
      setEquipmentType(linkedCase.equipment_type || "Split AC");
      setBrand(linkedCase.brand || "");
      setModel(linkedCase.model || "");
      setDescription(linkedCase.problem_description || "");
      setStep("new");
    }
  }, [linkedCase]);

  useEffect(() => {
    api.symptomsList(categoryId)
      .then((res) => setAvailableSymptoms(res.items || []))
      .catch(() => setAvailableSymptoms([]));
  }, [categoryId]);

  const activeCategory = categories.find((c) => c.id === categoryId);

  function selectCategory(cat: EquipmentCategory) {
    setCategoryId(cat.id);
    if (cat.equipment_types?.length) {
      setEquipmentType(cat.equipment_types[0]);
    }
  }

  async function extractSymptoms() {
    setBusy(true);
    setError("");
    try {
      const result = await api.extract({
        category_id: categoryId,
        equipment_type: equipmentType.trim(),
        brand: brand.trim(),
        model: model.trim(),
        description: description.trim(),
      });
      setSymptoms(result.symptoms || []);
      setStep("symptoms");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function findPaths() {
    setBusy(true);
    setError("");
    try {
      const canonicalIds = symptoms.filter((s) => !s.custom && !s.id.startsWith("manual-")).map((s) => s.id);
      const customLabels = symptoms.filter((s) => s.custom || s.id.startsWith("manual-")).map((s) => s.label);
      const result = await api.rank({
        category_id: categoryId,
        equipment_type: equipmentType.trim(),
        brand: brand.trim(),
        model: model.trim(),
        symptoms: canonicalIds.length ? canonicalIds : symptoms.map((s) => s.id),
        custom_symptoms: customLabels,
      });
      setRanked(result);
      setSelected(result.recommended);
      setActualDiagnosis(result.recommended?.name || "");
      setRepair(
        result.recommended?.name
          ? `Verified ${result.recommended.name} and restored normal operation.`
          : ""
      );
      setStep("results");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openDetail(path: DiagnosticPath) {
    setSelected(path);
    setActualDiagnosis(path.name);
    setStep("detail");
  }

  function beginResolution(path?: DiagnosticPath | null) {
    const target = path || selected;
    const initial: Record<string, { checked: boolean; result: string }> = {};
    (target?.checks || []).forEach((check) => {
      initial[check.id] = { checked: false, result: "" };
    });
    setCheckResults(initial);
    setStep("resolution");
  }

  async function saveResolution() {
    setBusy(true);
    setError("");
    try {
      const checkList = Object.entries(checkResults).map(([check_id, value]) => ({
        check_id,
        checked: String(value.checked),
        result: value.result,
      }));

      let result: any;
      if (linkedCase) {
        result = await api.resolveCase(linkedCase.id, {
          cause_id: selected?.cause_id || undefined,
          actual_diagnosis: actualDiagnosis.trim(),
          repair_performed: repair.trim(),
          parts_used: partsUsed.trim() || undefined,
          outcome,
          resolution_minutes: Number(minutes) || 0,
          check_results: checkList,
        });
      } else {
        const canonicalIds = symptoms.filter((s) => !s.custom && !s.id.startsWith("manual-")).map((s) => s.id);
        const customLabels = symptoms.filter((s) => s.custom || s.id.startsWith("manual-")).map((s) => s.label);
        result = await api.createCase({
          category_id: categoryId,
          equipment_type: equipmentType.trim(),
          brand: brand.trim(),
          model: model.trim(),
          description: description.trim(),
          symptoms: canonicalIds.length ? canonicalIds : symptoms.map((s) => s.id),
          custom_symptoms: customLabels,
          cause_id: selected?.cause_id || undefined,
          actual_diagnosis: actualDiagnosis.trim(),
          repair_performed: repair.trim(),
          parts_used: partsUsed.trim() || undefined,
          outcome,
          resolution_minutes: Number(minutes) || 0,
          check_results: checkList,
          user_email: user.email,
        });
      }
      setSuccessData(result);
      setStep("success");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const currentIdx = step === "success" ? 5 : Math.max(0, DIAG_STEPS.findIndex((s) => s.key === step));

  return (
    <View style={local.page}>
      {/* Step Progress Header */}
      <Card style={{ paddingVertical: 14 }}>
        <View style={local.stepperRow}>
          {DIAG_STEPS.map((st, idx) => {
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            return (
              <View key={st.key} style={local.stepItem}>
                <View
                  style={[
                    local.stepBar,
                    done && { backgroundColor: colors.green },
                    active && { backgroundColor: colors.orange },
                  ]}
                />
                <Text
                  style={[
                    local.stepLabel,
                    active && { color: colors.orangeText },
                    done && { color: colors.greenText },
                  ]}
                  numberOfLines={1}
                >
                  {st.label}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {error ? <ErrorBanner message={error} /> : null}

      {step === "new" && (
        <>
          <SectionTitle
            eyebrow={linkedCase ? `LINKED CASE ${linkedCase.case_number}` : "GUIDED DIAGNOSIS"}
            title="New Diagnostic Intake"
            action={
              linkedCase ? (
                <Pressable onPress={onClearLinkedCase}>
                  <Text style={{ color: colors.orange, fontSize: 12, fontWeight: "800" }}>Unlink Case</Text>
                </Pressable>
              ) : undefined
            }
          />

          <View style={isDesktop ? local.splitGrid : local.stack}>
            <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
              <Card>
                <Text style={shared.formEyebrow}>SERVICE CATEGORY & EQUIPMENT</Text>
                <View style={[shared.chipWrap, { marginBottom: 14 }]}>
                  {categories.map((cat) => (
                    <Chip
                      key={cat.id}
                      label={cat.name}
                      active={categoryId === cat.id}
                      onPress={() => selectCategory(cat)}
                    />
                  ))}
                </View>

                {activeCategory && (
                  <View
                    style={[
                      activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? shared.warnNotice : shared.notice,
                      { marginBottom: 14 },
                    ]}
                  >
                    <Icon
                      name={activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? "alert-outline" : "information-outline"}
                      size={17}
                      color={activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? colors.yellow : colors.blue}
                    />
                    <Text
                      style={
                        activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? shared.warnNoticeText : shared.noticeText
                      }
                    >
                      {activeCategory.diagnostic_coverage}: {activeCategory.coverage_note}
                    </Text>
                  </View>
                )}

                <Text style={shared.formEyebrow}>EQUIPMENT TYPE</Text>
                {activeCategory?.equipment_types?.length ? (
                  <View style={[shared.chipWrap, { marginBottom: 14 }]}>
                    {activeCategory.equipment_types.map((t) => (
                      <Chip key={t} label={t} active={equipmentType === t} onPress={() => setEquipmentType(t)} />
                    ))}
                  </View>
                ) : null}

                <Field label="EQUIPMENT TYPE *" value={equipmentType} onChangeText={setEquipmentType} />
                <View style={isTablet ? local.twoColForm : undefined}>
                  <View style={isTablet ? { flex: 1 } : undefined}>
                    <Field label="BRAND" value={brand} onChangeText={setBrand} placeholder="e.g. LG, Daikin, Kirloskar" />
                  </View>
                  <View style={isTablet ? { flex: 1 } : undefined}>
                    <Field label="MODEL (OPTIONAL)" value={model} onChangeText={setModel} placeholder="e.g. LS-Q18" />
                  </View>
                </View>
              </Card>
            </View>

            <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
              <Card accent>
                <View style={local.rowBetween}>
                  <Text style={shared.formEyebrow}>FIELD OBSERVATION</Text>
                  <Status label="NATURAL LANGUAGE" color={colors.blue} />
                </View>
                <Field
                  label="WHAT IS HAPPENING? *"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  placeholder="Describe symptoms, timing, sounds, pressure/temp readings, and visible conditions..."
                />
                <View style={[shared.warnNotice, { marginBottom: 14 }]}>
                  <Icon name="shield-alert-outline" size={17} color={colors.yellow} />
                  <Text style={shared.warnNoticeText}>
                    Advisory Only: AI extracts symptom observations to rank possibilities. The technician makes the confirmed diagnosis.
                  </Text>
                </View>
                <Button
                  label={busy ? "Extracting observations..." : "Extract Structured Symptoms"}
                  icon="creation"
                  onPress={extractSymptoms}
                  disabled={busy || description.trim().length < 8 || !equipmentType.trim()}
                />
              </Card>
            </View>
          </View>
        </>
      )}

      {step === "symptoms" && (
        <>
          <BackTitle
            title="Review Extracted Symptoms"
            copy="Confirm, remove, or append field observations before ranking diagnostic paths."
            onBack={() => setStep("new")}
          />

          <View style={isDesktop ? local.splitGrid : local.stack}>
            <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
              <Card accent>
                <Text style={shared.formEyebrow}>SELECTED SYMPTOMS ({symptoms.length})</Text>
                <View style={shared.chipWrap}>
                  {symptoms.map((item) => (
                    <Chip
                      key={item.id}
                      label={item.label}
                      active
                      removable
                      onPress={() => setSymptoms(symptoms.filter((s) => s.id !== item.id))}
                    />
                  ))}
                </View>

                <Text style={[shared.formEyebrow, { marginTop: 18 }]}>ADD CUSTOM FIELD OBSERVATION</Text>
                <View style={local.addRow}>
                  <View style={{ flex: 1 }}>
                    <Field label="" value={manualSymptom} onChangeText={setManualSymptom} placeholder="e.g. faint humming sound" />
                  </View>
                  <Pressable
                    onPress={() => {
                      const lbl = manualSymptom.trim();
                      if (!lbl) return;
                      setSymptoms([...symptoms, { id: `manual-${Date.now()}`, label: lbl, custom: true }]);
                      setManualSymptom("");
                    }}
                    style={local.addBtn}
                  >
                    <Icon name="plus" color="#FFFFFF" size={22} />
                  </Pressable>
                </View>

                <Button
                  label={busy ? "Searching knowledge vault..." : "Find Diagnostic Paths"}
                  icon="magnify"
                  onPress={findPaths}
                  disabled={busy || symptoms.length === 0}
                />
              </Card>
            </View>

            <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
              {availableSymptoms.length > 0 && (
                <Card>
                  <Text style={shared.formEyebrow}>CATEGORY SYMPTOM CATALOG</Text>
                  <View style={shared.chipWrap}>
                    {availableSymptoms
                      .filter((s) => !symptoms.some((sel) => sel.id === s.id))
                      .map((s) => (
                        <Chip key={s.id} label={`+ ${s.label}`} onPress={() => setSymptoms([...symptoms, s])} />
                      ))}
                  </View>
                </Card>
              )}
            </View>
          </View>
        </>
      )}

      {step === "results" && ranked && (
        <>
          <BackTitle
            title="Ranked Diagnostic Paths"
            copy={ranked.diagnostic_coverage || "Evidence-backed root cause possibilities"}
            onBack={() => setStep("symptoms")}
          />

          <View style={ranked.recommended ? shared.notice : shared.warnNotice}>
            <Icon
              name={ranked.recommended ? "shield-search" : "alert-outline"}
              color={ranked.recommended ? colors.blue : colors.yellow}
              size={20}
            />
            <Text style={ranked.recommended ? shared.noticeText : shared.warnNoticeText}>{ranked.method}</Text>
          </View>

          {ranked.recommended ? (
            <View style={isDesktop ? local.splitGrid : local.stack}>
              <View style={isDesktop ? { flex: 6, gap: 12 } : local.stack}>
                <SectionTitle eyebrow="RECOMMENDED FIRST CHECK" title="Strongest Signal" />
                <Pressable onPress={() => openDetail(ranked.recommended!)}>
                  {({ hovered }: any) => (
                    <Card accent style={hovered ? local.cardHover : undefined}>
                      <View style={local.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={local.pathName}>{ranked.recommended!.name}</Text>
                          <Text style={local.pathSub}>{ranked.recommended!.compatibility}</Text>
                        </View>
                        <View style={local.scoreBox}>
                          <Text style={local.scoreVal}>{ranked.recommended!.score}</Text>
                          <Text style={local.scoreLbl}>SIGNAL</Text>
                        </View>
                      </View>
                      <View style={{ marginTop: 12, gap: 5 }}>
                        {ranked.recommended!.why.map((w) => (
                          <Text key={w} style={local.bulletText}>• {w}</Text>
                        ))}
                      </View>
                      <View style={{ marginTop: 14 }}>
                        <Button label="Inspect Checks & History" icon="arrow-right" small onPress={() => openDetail(ranked.recommended!)} />
                      </View>
                    </Card>
                  )}
                </Pressable>
              </View>

              <View style={isDesktop ? { flex: 6, gap: 12 } : local.stack}>
                {ranked.alternatives.length > 0 && (
                  <>
                    <SectionTitle eyebrow="ALTERNATIVE PATHS" title="Differential Options" />
                    {ranked.alternatives.map((path, idx) => (
                      <Pressable key={path.cause_id} onPress={() => openDetail(path)}>
                        {({ hovered }: any) => (
                          <Card style={hovered ? local.cardHover : undefined}>
                            <View style={local.rowBetween}>
                              <View style={{ flex: 1 }}>
                                <Text style={local.itemTitle}>0{idx + 2}. {path.name}</Text>
                                <Text style={local.pathSub}>
                                  {path.evidence} evidence · {path.matched_symptoms.length} matched
                                </Text>
                              </View>
                              <Text style={{ color: colors.orange, fontWeight: "900", fontSize: 16 }}>{path.score}</Text>
                            </View>
                          </Card>
                        )}
                      </Pressable>
                    ))}
                  </>
                )}
              </View>
            </View>
          ) : (
            <Card>
              <Text style={local.itemTitle}>Limited Diagnostic Dataset for Category</Text>
              <Text style={[local.bulletText, { marginTop: 6 }]}>
                {ranked.coverage_note || "No deterministic rules matched this category. Proceed directly to record technician findings and field resolution."}
              </Text>
              <View style={{ marginTop: 14 }}>
                <Button label="Record Technician Findings & Outcome" icon="clipboard-check-outline" onPress={() => beginResolution(null)} />
              </View>
            </Card>
          )}
        </>
      )}

      {step === "detail" && selected && (
        <>
          <BackTitle title={selected.name} copy={`${selected.confidence} confidence · Signal ${selected.score}`} onBack={() => setStep("results")} />
          <View style={isDesktop ? local.splitGrid : local.stack}>
            <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
              <Card accent>
                <Text style={shared.formEyebrow}>FAILURE PATTERN</Text>
                <Text style={local.bulletText}>{selected.failure_pattern}</Text>
              </Card>

              <Card>
                <Text style={shared.formEyebrow}>RECOMMENDED CHECKS ({selected.checks.length})</Text>
                {selected.checks.map((chk, idx) => (
                  <View key={chk.id} style={[local.checkRow, idx === 0 && { borderTopWidth: 0 }]}>
                    <Text style={local.itemTitle}>{idx + 1}. {chk.name}</Text>
                    <Text style={local.pathSub}>{chk.prompt}</Text>
                  </View>
                ))}
              </Card>
            </View>

            <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
              {selected.cases?.length > 0 && (
                <Card>
                  <Text style={shared.formEyebrow}>HISTORICAL CASES ({selected.cases.length})</Text>
                  {selected.cases.slice(0, 3).map((hc: any, idx: number) => (
                    <View key={hc.id} style={[local.checkRow, idx === 0 && { borderTopWidth: 0 }]}>
                      <Text style={local.itemTitle}>{hc.brand} {hc.model}</Text>
                      <Text style={local.pathSub}>{hc.resolution}</Text>
                    </View>
                  ))}
                </Card>
              )}

              <Button label="Perform Checks & Record Outcome" icon="clipboard-check-outline" onPress={() => beginResolution(selected)} />
            </View>
          </View>
        </>
      )}

      {step === "resolution" && (
        <>
          <BackTitle
            title="Record Field Resolution"
            copy={linkedCase ? `Updating case ${linkedCase.case_number}` : "Capture confirmed diagnosis & repair."}
            onBack={() => setStep(selected ? "detail" : "results")}
          />

          <View style={isDesktop ? local.splitGrid : local.stack}>
            {(selected?.checks || []).length > 0 && (
              <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
                <Card>
                  <Text style={shared.formEyebrow}>DIAGNOSTIC CHECKLIST</Text>
                  {selected!.checks.map((chk, idx) => {
                    const val = checkResults[chk.id] || { checked: false, result: "" };
                    return (
                      <View key={chk.id} style={[local.checkRow, idx === 0 && { borderTopWidth: 0 }]}>
                        <Pressable
                          onPress={() => setCheckResults({ ...checkResults, [chk.id]: { ...val, checked: !val.checked } })}
                          style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                        >
                          <Icon
                            name={val.checked ? "checkbox-marked" : "checkbox-blank-outline"}
                            color={val.checked ? colors.green : colors.muted}
                            size={20}
                          />
                          <Text style={local.itemTitle}>{idx + 1}. {chk.name}</Text>
                        </Pressable>
                        <TextInput
                          value={val.result}
                          onChangeText={(txt) => setCheckResults({ ...checkResults, [chk.id]: { ...val, result: txt } })}
                          placeholder="Observed measurement or result"
                          placeholderTextColor={colors.placeholder}
                          style={local.resultInput}
                        />
                      </View>
                    );
                  })}
                </Card>
              </View>
            )}

            <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
              <Card>
                <Text style={shared.formEyebrow}>FINAL FIELD RECORD</Text>
                <Field label="ACTUAL DIAGNOSIS *" value={actualDiagnosis} onChangeText={setActualDiagnosis} placeholder="Confirmed root cause" />
                <Field label="REPAIR PERFORMED *" value={repair} onChangeText={setRepair} multiline placeholder="Work completed and verification" />
                <View style={isTablet ? local.twoColForm : undefined}>
                  <View style={isTablet ? { flex: 1 } : undefined}>
                    <Field label="PARTS USED (OPTIONAL)" value={partsUsed} onChangeText={setPartsUsed} placeholder="e.g. Run capacitor 35uF" />
                  </View>
                  <View style={isTablet ? { flex: 1 } : undefined}>
                    <Field label="RESOLUTION TIME (MIN)" value={minutes} onChangeText={setMinutes} keyboardType="numeric" />
                  </View>
                </View>
                <View style={[shared.chipWrap, { marginBottom: 16 }]}>
                  <Chip label="Yes, resolved" active={outcome === "resolved"} onPress={() => setOutcome("resolved")} />
                  <Chip label="No, unresolved / follow-up" active={outcome === "unresolved"} onPress={() => setOutcome("unresolved")} />
                </View>
                <Button
                  label={busy ? "Saving..." : "Save Field Outcome"}
                  icon="content-save-check-outline"
                  onPress={saveResolution}
                  disabled={busy || !actualDiagnosis.trim() || !repair.trim()}
                />
              </Card>
            </View>
          </View>
        </>
      )}

      {step === "success" && (
        <Card accent style={{ alignItems: "center", paddingVertical: 32 }}>
          <Icon name="check-decagram" size={50} color={colors.green} />
          <Text style={[local.pathName, { marginTop: 12, textAlign: "center" }]}>Field Outcome Captured</Text>
          <Text style={[local.pathSub, { textAlign: "center", marginVertical: 10, maxWidth: 460 }]}>
            {successData?.message || "Saved to PostgreSQL and queued for senior review."}
          </Text>
          <View style={[shared.metricsRow, { marginVertical: 16, width: "100%", maxWidth: 520 }]}>
            <Metric value={successData?.case?.case_number || "SAVED"} label="case number" color={colors.orange} />
            <Metric value={successData?.case?.status || "PENDING_REVIEW"} label="workflow status" color={colors.green} />
          </View>
          <Button
            label={linkedCase ? "View Updated Case" : "Return to Dashboard"}
            icon="arrow-right"
            onPress={() => onDone(successData?.case?.id)}
          />
        </Card>
      )}
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  const webPointer = Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {};
  return {
    page: { gap: 18 },
    stack: { gap: 16 },
    splitGrid: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 18 },
    twoColForm: { flexDirection: "row" as const, gap: 12 },
    stepperRow: { flexDirection: "row" as const, gap: 8 },
    stepItem: { flex: 1, gap: 6 },
    stepBar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
    stepLabel: { color: colors.muted, fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.4 },
    rowBetween: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const, gap: 10 },
    cardHover: { borderColor: colors.orangeBorder },
    addRow: { flexDirection: "row" as const, alignItems: "flex-end" as const, gap: 8 },
    addBtn: {
      width: 46,
      height: 46,
      borderRadius: 11,
      backgroundColor: colors.orange,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      marginBottom: 14,
      ...webPointer,
    },
    pathName: { color: colors.text, fontSize: 18, fontWeight: "900" as const },
    pathSub: { color: colors.muted, fontSize: 12, marginTop: 3 },
    itemTitle: { color: colors.text, fontSize: 14, fontWeight: "800" as const },
    scoreBox: {
      minWidth: 64,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      alignItems: "center" as const,
    },
    scoreVal: { color: colors.orange, fontSize: 22, fontWeight: "900" as const },
    scoreLbl: { color: colors.orangeText, fontSize: 9, fontWeight: "900" as const },
    bulletText: { color: colors.soft, fontSize: 13, lineHeight: 19 },
    checkRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle, gap: 6 },
    resultInput: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: 9,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
      fontSize: 13,
    },
  };
}
