import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "@/src/servicevault";
import type { DiagnosticPath, EquipmentCategory, ServiceCaseItem, Symptom, User } from "@/src/types";
import {
  BackTitle,
  Button,
  C,
  Card,
  Chip,
  ErrorBanner,
  Field,
  Icon,
  Metric,
  SectionTitle,
  Status,
  styles,
} from "@/src/components";

type Step = "new" | "symptoms" | "results" | "detail" | "resolution" | "success";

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

  return (
    <View style={styles.rowGap}>
      {error ? <ErrorBanner message={error} /> : null}

      {step === "new" && (
        <>
          <SectionTitle
            eyebrow={linkedCase ? `LINKED CASE ${linkedCase.case_number}` : "GUIDED DIAGNOSIS"}
            title="New diagnostic intake"
            action={
              linkedCase ? (
                <Pressable onPress={onClearLinkedCase}>
                  <Text style={{ color: C.orange, fontSize: 12, fontWeight: "800" }}>Unlink</Text>
                </Pressable>
              ) : undefined
            }
          />

          <Card>
            <Text style={styles.formEyebrow}>SERVICE CATEGORY</Text>
            <View style={[styles.chipWrap, { marginBottom: 14 }]}>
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
                  activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? styles.warnNotice : styles.notice,
                  { marginBottom: 14 },
                ]}
              >
                <Icon
                  name={activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? "alert-outline" : "information-outline"}
                  size={17}
                  color={activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? C.yellow : C.blue}
                />
                <Text
                  style={
                    activeCategory.diagnostic_coverage === "TRIAGE_ONLY" ? styles.warnNoticeText : styles.noticeText
                  }
                >
                  {activeCategory.diagnostic_coverage}: {activeCategory.coverage_note}
                </Text>
              </View>
            )}

            <Text style={styles.formEyebrow}>EQUIPMENT TYPE</Text>
            {activeCategory?.equipment_types?.length ? (
              <View style={[styles.chipWrap, { marginBottom: 14 }]}>
                {activeCategory.equipment_types.map((t) => (
                  <Chip key={t} label={t} active={equipmentType === t} onPress={() => setEquipmentType(t)} />
                ))}
              </View>
            ) : null}

            <Field label="EQUIPMENT TYPE *" value={equipmentType} onChangeText={setEquipmentType} />
            <Field label="BRAND" value={brand} onChangeText={setBrand} placeholder="e.g. LG, Daikin, Kirloskar" />
            <Field label="MODEL (OPTIONAL)" value={model} onChangeText={setModel} placeholder="e.g. LS-Q18" />
          </Card>

          <Card>
            <View style={local.rowBetween}>
              <Text style={styles.formEyebrow}>FIELD OBSERVATION</Text>
              <Status label="NATURAL LANGUAGE" color={C.blue} />
            </View>
            <Field
              label="WHAT IS HAPPENING?"
              value={description}
              onChangeText={setDescription}
              multiline
              placeholder="Describe symptoms, timing, sounds, pressure/temp readings, and visible conditions..."
            />
          </Card>

          <Button
            label={busy ? "Extracting observations..." : "Extract structured symptoms"}
            icon="creation"
            onPress={extractSymptoms}
            disabled={busy || description.trim().length < 8 || !equipmentType.trim()}
          />
          <Text style={styles.trustNote}>AI identifies observations only. The technician makes the final diagnosis.</Text>
        </>
      )}

      {step === "symptoms" && (
        <>
          <BackTitle
            title="Review symptoms"
            copy="Confirm or add observations before ranking diagnostic paths."
            onBack={() => setStep("new")}
          />

          <Text style={styles.formEyebrow}>SELECTED SYMPTOMS ({symptoms.length})</Text>
          <View style={styles.chipWrap}>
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

          {availableSymptoms.length > 0 && (
            <Card>
              <Text style={styles.formEyebrow}>CATEGORY SYMPTOM CATALOG</Text>
              <View style={styles.chipWrap}>
                {availableSymptoms
                  .filter((s) => !symptoms.some((sel) => sel.id === s.id))
                  .map((s) => (
                    <Chip key={s.id} label={`+ ${s.label}`} onPress={() => setSymptoms([...symptoms, s])} />
                  ))}
              </View>
            </Card>
          )}

          <Card>
            <Text style={styles.formEyebrow}>ADD CUSTOM FIELD OBSERVATION</Text>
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
                <Icon name="plus" color="#fff" size={22} />
              </Pressable>
            </View>
          </Card>

          <Button
            label={busy ? "Searching knowledge vault..." : "Find diagnostic paths"}
            icon="magnify"
            onPress={findPaths}
            disabled={busy || symptoms.length === 0}
          />
        </>
      )}

      {step === "results" && ranked && (
        <>
          <BackTitle
            title="Diagnostic paths"
            copy={ranked.diagnostic_coverage || "Evidence-backed possibilities"}
            onBack={() => setStep("symptoms")}
          />

          <View style={ranked.recommended ? styles.notice : styles.warnNotice}>
            <Icon
              name={ranked.recommended ? "shield-search" : "alert-outline"}
              color={ranked.recommended ? C.blue : C.yellow}
              size={20}
            />
            <Text style={ranked.recommended ? styles.noticeText : styles.warnNoticeText}>{ranked.method}</Text>
          </View>

          {ranked.recommended ? (
            <>
              <SectionTitle eyebrow="RECOMMENDED FIRST CHECK" title="Strongest signal" />
              <Pressable onPress={() => openDetail(ranked.recommended!)}>
                <Card accent>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.pathName}>{ranked.recommended.name}</Text>
                      <Text style={local.pathSub}>{ranked.recommended.compatibility}</Text>
                    </View>
                    <View style={{ alignItems: "center" }}>
                      <Text style={local.scoreVal}>{ranked.recommended.score}</Text>
                      <Text style={local.scoreLbl}>SIGNAL</Text>
                    </View>
                  </View>
                  <View style={{ marginTop: 10, gap: 4 }}>
                    {ranked.recommended.why.map((w) => (
                      <Text key={w} style={local.bulletText}>• {w}</Text>
                    ))}
                  </View>
                </Card>
              </Pressable>

              {ranked.alternatives.length > 0 && (
                <>
                  <SectionTitle eyebrow="ALTERNATIVE PATHS" title="Differential options" />
                  {ranked.alternatives.map((path, idx) => (
                    <Pressable key={path.cause_id} onPress={() => openDetail(path)}>
                      <Card>
                        <View style={local.rowBetween}>
                          <View style={{ flex: 1 }}>
                            <Text style={local.itemTitle}>0{idx + 2}. {path.name}</Text>
                            <Text style={local.pathSub}>{path.evidence} evidence · {path.matched_symptoms.length} matched</Text>
                          </View>
                          <Text style={{ color: C.orange, fontWeight: "900", fontSize: 16 }}>{path.score}</Text>
                        </View>
                      </Card>
                    </Pressable>
                  ))}
                </>
              )}
            </>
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
          <Card>
            <Text style={styles.formEyebrow}>FAILURE PATTERN</Text>
            <Text style={local.bulletText}>{selected.failure_pattern}</Text>
          </Card>

          <Card>
            <Text style={styles.formEyebrow}>RECOMMENDED CHECKS ({selected.checks.length})</Text>
            {selected.checks.map((chk, idx) => (
              <View key={chk.id} style={local.checkRow}>
                <Text style={local.itemTitle}>{idx + 1}. {chk.name}</Text>
                <Text style={local.pathSub}>{chk.prompt}</Text>
              </View>
            ))}
          </Card>

          {selected.cases?.length > 0 && (
            <Card>
              <Text style={styles.formEyebrow}>HISTORICAL CASES ({selected.cases.length})</Text>
              {selected.cases.slice(0, 3).map((hc: any) => (
                <View key={hc.id} style={local.checkRow}>
                  <Text style={local.itemTitle}>{hc.brand} {hc.model}</Text>
                  <Text style={local.pathSub}>{hc.resolution}</Text>
                </View>
              ))}
            </Card>
          )}

          <Button label="Perform Checks & Record Outcome" icon="clipboard-check-outline" onPress={() => beginResolution(selected)} />
        </>
      )}

      {step === "resolution" && (
        <>
          <BackTitle
            title="Record field resolution"
            copy={linkedCase ? `Updating case ${linkedCase.case_number}` : "Capture confirmed diagnosis & repair."}
            onBack={() => setStep(selected ? "detail" : "results")}
          />

          {(selected?.checks || []).length > 0 && (
            <Card>
              <Text style={styles.formEyebrow}>DIAGNOSTIC CHECKS</Text>
              {selected!.checks.map((chk, idx) => {
                const val = checkResults[chk.id] || { checked: false, result: "" };
                return (
                  <View key={chk.id} style={local.checkRow}>
                    <Pressable
                      onPress={() => setCheckResults({ ...checkResults, [chk.id]: { ...val, checked: !val.checked } })}
                      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                    >
                      <Icon
                        name={val.checked ? "checkbox-marked" : "checkbox-blank-outline"}
                        color={val.checked ? C.green : C.muted}
                        size={20}
                      />
                      <Text style={local.itemTitle}>{idx + 1}. {chk.name}</Text>
                    </Pressable>
                    <TextInput
                      value={val.result}
                      onChangeText={(txt) => setCheckResults({ ...checkResults, [chk.id]: { ...val, result: txt } })}
                      placeholder="Observed measurement or result"
                      placeholderTextColor="#64748B"
                      style={local.resultInput}
                    />
                  </View>
                );
              })}
            </Card>
          )}

          <Card>
            <Text style={styles.formEyebrow}>FINAL FIELD RECORD</Text>
            <Field label="ACTUAL DIAGNOSIS *" value={actualDiagnosis} onChangeText={setActualDiagnosis} placeholder="Confirmed root cause" />
            <Field label="REPAIR PERFORMED *" value={repair} onChangeText={setRepair} multiline placeholder="Work completed and verification" />
            <Field label="PARTS USED (OPTIONAL)" value={partsUsed} onChangeText={setPartsUsed} placeholder="e.g. Run capacitor 35uF" />
            <Field label="RESOLUTION TIME (MINUTES)" value={minutes} onChangeText={setMinutes} keyboardType="numeric" />
            <View style={styles.chipWrap}>
              <Chip label="Yes, resolved" active={outcome === "resolved"} onPress={() => setOutcome("resolved")} />
              <Chip label="No, unresolved / follow-up" active={outcome === "unresolved"} onPress={() => setOutcome("unresolved")} />
            </View>
          </Card>

          <Button
            label={busy ? "Saving..." : "Save field outcome"}
            icon="content-save-check-outline"
            onPress={saveResolution}
            disabled={busy || !actualDiagnosis.trim() || !repair.trim()}
          />
        </>
      )}

      {step === "success" && (
        <Card accent style={{ alignItems: "center", paddingVertical: 28 }}>
          <Icon name="check-decagram" size={48} color={C.green} />
          <Text style={[local.pathName, { marginTop: 12, textAlign: "center" }]}>Field Outcome Captured</Text>
          <Text style={[local.pathSub, { textAlign: "center", marginVertical: 10 }]}>
            {successData?.message || "Saved to PostgreSQL and queued for senior review."}
          </Text>
          <View style={[styles.metricsRow, { marginVertical: 14 }]}>
            <Metric value={successData?.case?.case_number || "SAVED"} label="case number" color={C.orange} />
            <Metric value={successData?.case?.status || "PENDING_REVIEW"} label="workflow status" color={C.green} />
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

const local = StyleSheet.create({
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  addRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  addBtn: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: C.orange,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  pathName: { color: C.text, fontSize: 18, fontWeight: "900" },
  pathSub: { color: C.muted, fontSize: 12, marginTop: 3 },
  itemTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  scoreVal: { color: C.orange, fontSize: 22, fontWeight: "900" },
  scoreLbl: { color: C.muted, fontSize: 9, fontWeight: "900" },
  bulletText: { color: C.soft, fontSize: 13, lineHeight: 19 },
  checkRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#232B35", gap: 6 },
  resultInput: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    fontSize: 13,
  },
});
