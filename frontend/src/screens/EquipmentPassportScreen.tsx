import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Share, Text, View, useWindowDimensions } from "react-native";
import * as Print from "expo-print";
import { api } from "@/src/servicevault";
import type {
  EquipmentCategory,
  EquipmentItem,
  EquipmentPassportDetail,
  EquipmentPassportSummary,
  User,
} from "@/src/types";
import {
  buildPrintablePassportHtml,
  downloadPassportQrPngOnWeb,
  printPassportHtmlOnWeb,
} from "@/src/utils/qrPassport";
import { QrCodeMatrix } from "@/src/components/QrCodeMatrix";
import { QrScannerScreen } from "@/src/screens/QrScannerScreen";
import {
  BackTitle,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  Field,
  Icon,
  KPIStatCard,
  Loading,
  SearchInput,
  SectionTitle,
  Status,
  SuccessBanner,
  statusColor,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

type PassportViewMode = "directory" | "scanner" | "detail";

function formatDisplayDate(raw?: string | null): string {
  if (!raw) return "Not recorded";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function passportStatusColor(status: string, colors: ThemeColors): string {
  const normalized = (status || "").toUpperCase();
  if (normalized === "OPERATIONAL") return colors.green;
  if (normalized === "UNDER_SERVICE") return colors.orange;
  return statusColor(normalized, colors);
}

export function EquipmentPassportScreen({
  user,
  categories,
  onOpenCase,
  onAskAssistant,
}: {
  user: User;
  categories: EquipmentCategory[];
  onOpenCase: (caseId: string) => void;
  onAskAssistant: (eq: EquipmentItem) => void;
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const isTablet = width >= 680;

  const [viewMode, setViewMode] = useState<PassportViewMode>("directory");
  const [directory, setDirectory] = useState<EquipmentPassportSummary[]>([]);
  const [passport, setPassport] = useState<EquipmentPassportDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [showPrintablePreview, setShowPrintablePreview] = useState(false);

  // Create Service Case form state (preselected with existing equipment ID)
  const [creatingCase, setCreatingCase] = useState(false);
  const [casePriority, setCasePriority] = useState("MEDIUM");
  const [caseDescription, setCaseDescription] = useState("");
  const [assignToSelf, setAssignToSelf] = useState(user.role === "technician");
  const [createdCaseId, setCreatedCaseId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (user.role !== "customer") {
      loadDirectory();
    }
  }, [user.role]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((item) => {
      if (categoryFilter && item.category_id !== categoryFilter) return false;
      if (!q) return true;
      return [
        item.name,
        item.qr_identity,
        item.brand,
        item.equipment_type,
        item.model,
        item.serial_number,
        item.location,
        item.customer_name,
        item.category_name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [directory, searchQuery, categoryFilter]);

  if (user.role === "customer") {
    return (
      <View style={local.page}>
        <ErrorBanner message="Equipment Passport is restricted to authorized technicians, senior technicians, and managers." />
      </View>
    );
  }

  async function loadDirectory() {
    setBusy(true);
    setError("");
    try {
      const res = await api.passportList();
      setDirectory(res.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openPassportByEquipment(equipmentId: string) {
    setBusy(true);
    setError("");
    setSuccess("");
    setCreatingCase(false);
    setCreatedCaseId(null);
    setShowPrintablePreview(false);
    try {
      const res = await api.passportByEquipment(equipmentId);
      setPassport(res.passport);
      setViewMode("detail");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCase() {
    if (!passport) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.passportCreateCase(passport.equipment.id, {
        priority: casePriority,
        problem_description: caseDescription.trim(),
        assign_to_self: assignToSelf,
      });
      setCaseDescription("");
      setCreatingCase(false);
      setCreatedCaseId(res.case?.id || null);
      setSuccess(res.message || "Service case created for this equipment.");
      const refreshed = await api.passportByEquipment(passport.equipment.id);
      setPassport(refreshed.passport);
      void loadDirectory();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleAskAi() {
    if (!passport) return;
    const eq = passport.equipment;
    const equipmentContext: EquipmentItem = {
      id: eq.id,
      owner_id: eq.customer_id || "",
      owner_name: eq.customer_name || undefined,
      category_id: eq.category_id,
      category_name: eq.category_name,
      diagnostic_coverage: eq.diagnostic_coverage || undefined,
      equipment_type: eq.equipment_type,
      brand: eq.brand,
      model: eq.model || undefined,
      serial_number: eq.serial_number || undefined,
      purchase_date: eq.purchase_date || undefined,
      installation_date: eq.installation_date || undefined,
      warranty_info: eq.warranty_info || undefined,
      location: eq.location || undefined,
      description: eq.description || undefined,
      service_count: passport.summary.total_cases,
    };
    onAskAssistant(equipmentContext);
  }

  async function handlePrintLabel() {
    if (!passport) return;
    setError("");
    try {
      const html = buildPrintablePassportHtml(passport);
      if (Platform.OS === "web") {
        const printed = printPassportHtmlOnWeb(html);
        if (!printed) {
          setError("Unable to open print preview in this browser.");
        }
      } else {
        await Print.printAsync({ html });
      }
    } catch (err: any) {
      setError(err?.message || "Printing failed.");
    }
  }

  async function handleDownloadOrShareQr() {
    if (!passport) return;
    setError("");
    setSuccess("");
    try {
      if (Platform.OS === "web") {
        await downloadPassportQrPngOnWeb(passport);
        setSuccess("QR code PNG downloaded.");
      } else {
        const eq = passport.equipment;
        await Share.share({
          title: `ServiceVault Passport — ${eq.name}`,
          message: [
            `ServiceVault Equipment Passport`,
            `Equipment: ${eq.name}`,
            eq.model ? `Model: ${eq.model}` : null,
            eq.serial_number ? `Serial: ${eq.serial_number}` : null,
            `QR Identity: ${passport.qr_identity}`,
          ]
            .filter(Boolean)
            .join("\n"),
        });
      }
    } catch (err: any) {
      setError(err?.message || "Unable to share or download QR code.");
    }
  }

  if (viewMode === "scanner") {
    return (
      <QrScannerScreen
        user={user}
        onBack={() => setViewMode(passport ? "detail" : "directory")}
        onPassportResolved={(resolved) => {
          setPassport(resolved);
          setCreatingCase(false);
          setCreatedCaseId(null);
          setShowPrintablePreview(false);
          setError("");
          setSuccess("");
          setViewMode("detail");
        }}
      />
    );
  }

  if (viewMode === "detail" && passport) {
    const eq = passport.equipment;
    const summary = passport.summary;
    const history = passport.service_history || [];

    return (
      <View style={local.page}>
        <BackTitle
          title={eq.name}
          copy={`${eq.category_name} · QR ${passport.qr_identity}`}
          onBack={() => {
            setCreatingCase(false);
            setCreatedCaseId(null);
            setViewMode("directory");
          }}
        />

        {success ? (
          <SuccessBanner message={success} />
        ) : null}
        {createdCaseId ? (
          <View style={local.inlineActionBanner}>
            <Text style={local.metaLine}>New service case linked to {eq.name}.</Text>
            <Button
              label="Open Created Case"
              icon="clipboard-arrow-right-outline"
              small
              onPress={() => onOpenCase(createdCaseId)}
            />
          </View>
        ) : null}
        {error ? <ErrorBanner message={error} /> : null}

        {/* Service Summary KPI Strip */}
        <View style={local.kpiRow}>
          <KPIStatCard
            label="Total Service Cases"
            value={summary.total_cases}
            subtitle="All logged records"
            icon="clipboard-text-outline"
            tone="blue"
          />
          <KPIStatCard
            label="Active / Open"
            value={summary.open_cases}
            subtitle="In progress or queued"
            icon="wrench-clock"
            tone={summary.open_cases > 0 ? "orange" : "green"}
          />
          <KPIStatCard
            label="Resolved"
            value={summary.resolved_cases}
            subtitle="Completed or closed"
            icon="check-decagram-outline"
            tone="green"
          />
          <KPIStatCard
            label="Last Service"
            value={summary.last_service_at ? formatDisplayDate(summary.last_service_at) : "None"}
            subtitle="Most recent activity"
            icon="calendar-clock"
          />
        </View>

        <View style={isDesktop ? local.splitGrid : local.stack}>
          {/* Left Column: Identity, Information, Digital & Printable QR, Actions */}
          <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
            <Card accent>
              <View style={local.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={shared.formEyebrow}>EQUIPMENT IDENTITY</Text>
                  <Text style={local.title}>{eq.name}</Text>
                </View>
                <Status
                  label={eq.status}
                  color={passportStatusColor(eq.status, colors)}
                />
              </View>

              <View style={local.specList}>
                <SpecRow label="Category" value={eq.category_name} />
                <SpecRow label="Manufacturer" value={eq.manufacturer || eq.brand} />
                <SpecRow label="Model" value={eq.model || "Not recorded"} />
                <SpecRow label="Serial Number" value={eq.serial_number || "Not recorded"} />
                <SpecRow label="QR Identity" value={passport.qr_identity} monospace />
              </View>
            </Card>

            <Card>
              <Text style={shared.formEyebrow}>EQUIPMENT INFORMATION</Text>
              <View style={local.specList}>
                <SpecRow label="Customer" value={eq.customer_name || "Not recorded"} />
                <SpecRow label="Location" value={eq.location || "Not recorded"} />
                <SpecRow label="Purchase Date" value={eq.purchase_date || "Not recorded"} />
                <SpecRow label="Installed" value={eq.installation_date || "Not recorded"} />
                <SpecRow label="Warranty" value={eq.warranty_info || "Not recorded"} />
              </View>
              {eq.description ? (
                <Text style={[local.metaLine, { marginTop: 10 }]}>Notes: {eq.description}</Text>
              ) : null}
            </Card>

            {/* Digital & Printable QR Code Card */}
            <Card>
              <View style={local.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={shared.formEyebrow}>DIGITAL & PRINTABLE QR</Text>
                  <Text style={local.sub}>Persistent non-sequential equipment identity</Text>
                </View>
                <Button
                  label={showPrintablePreview ? "Hide Label" : "Label Preview"}
                  icon="tag-outline"
                  secondary
                  small
                  onPress={() => setShowPrintablePreview((prev) => !prev)}
                />
              </View>

              {showPrintablePreview ? (
                <View style={local.printableLabelCard}>
                  <View style={local.printableHeader}>
                    <Text style={local.printableBrand}>SERVICEVAULT</Text>
                    <Text style={local.printableTag}>EQUIPMENT PASSPORT</Text>
                  </View>
                  <View style={local.printableBody}>
                    <QrCodeMatrix value={passport.qr_identity} size={140} quietZoneModules={4} />
                    <View style={{ flex: 1, minWidth: 140, gap: 4 }}>
                      <Text style={local.printableEqName}>{eq.name}</Text>
                      <Text style={local.printableMeta}>Model: {eq.model || "Not specified"}</Text>
                      <Text style={local.printableMeta}>Serial: {eq.serial_number || "Not specified"}</Text>
                      {eq.location ? (
                        <Text style={local.printableMeta}>Site: {eq.location}</Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={local.printableTokenBox}>
                    <Text style={local.printableTokenText}>{passport.qr_identity}</Text>
                  </View>
                  <Text style={local.printableInstruction}>
                    Scan with ServiceVault Staff QR Scanner to access service history and field diagnostics.
                  </Text>
                </View>
              ) : (
                <View style={local.qrCenterBox}>
                  <QrCodeMatrix value={passport.qr_identity} size={184} quietZoneModules={4} />
                  <Text style={local.qrCodeText}>{passport.qr_identity}</Text>
                </View>
              )}

              <View style={local.qrActionsRow}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Print Label"
                    icon="printer-outline"
                    secondary
                    small
                    onPress={handlePrintLabel}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label={Platform.OS === "web" ? "Download PNG" : "Share QR ID"}
                    icon={Platform.OS === "web" ? "download-outline" : "share-variant-outline"}
                    secondary
                    small
                    onPress={handleDownloadOrShareQr}
                  />
                </View>
              </View>
            </Card>

            {/* Staff Field Actions */}
            <Card>
              <Text style={shared.formEyebrow}>FIELD ACTIONS</Text>
              <View style={{ gap: 8 }}>
                <Button
                  label={creatingCase ? "Close Case Form" : "Create Service Case"}
                  icon="clipboard-plus-outline"
                  onPress={() => setCreatingCase((prev) => !prev)}
                  testID="passport-create-case-toggle"
                />
                <Button
                  label="AI Troubleshooting"
                  icon="robot-outline"
                  secondary
                  onPress={handleAskAi}
                  testID="passport-ai-troubleshoot"
                />
                <Button
                  label="Scan Another QR"
                  icon="qrcode-scan"
                  secondary
                  onPress={() => setViewMode("scanner")}
                />
              </View>
            </Card>
          </View>

          {/* Right Column: Optional Create Case Panel + Service History */}
          <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
            {creatingCase && (
              <Card accent>
                <SectionTitle
                  eyebrow="PREFILLED ASSET INTAKE"
                  title={`Create Service Case for ${eq.name}`}
                />
                <View style={local.lockedAssetPill}>
                  <Icon name="lock-outline" size={15} color={colors.orange} />
                  <Text style={local.lockedAssetText}>
                    Linked to existing equipment ({eq.serial_number || passport.qr_identity}) — no duplicate asset will be created.
                  </Text>
                </View>

                <Text style={[shared.formEyebrow, { marginTop: 14 }]}>PRIORITY LEVEL</Text>
                <View style={[shared.chipWrap, { marginBottom: 14 }]}>
                  {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => (
                    <Chip key={p} label={p} active={casePriority === p} onPress={() => setCasePriority(p)} />
                  ))}
                </View>

                <Field
                  label="SYMPTOMS & PROBLEM DESCRIPTION *"
                  value={caseDescription}
                  onChangeText={setCaseDescription}
                  multiline
                  placeholder="Describe the observed fault, noises, error codes, or inspection findings (min 8 characters)..."
                  testID="passport-case-description"
                />

                {user.role !== "technician" && (
                  <Pressable
                    onPress={() => setAssignToSelf((prev) => !prev)}
                    style={local.checkRow}
                  >
                    <Icon
                      name={assignToSelf ? "checkbox-marked" : "checkbox-blank-outline"}
                      size={20}
                      color={colors.orange}
                    />
                    <Text style={local.metaLine}>Assign this new case directly to me</Text>
                  </Pressable>
                )}

                <View style={local.qrActionsRow}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={busy ? "Creating..." : "Submit Service Case"}
                      icon="send"
                      onPress={handleCreateCase}
                      disabled={busy || caseDescription.trim().length < 8}
                      testID="passport-case-submit"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Cancel"
                      secondary
                      onPress={() => setCreatingCase(false)}
                      disabled={busy}
                    />
                  </View>
                </View>
              </Card>
            )}

            <Card>
              <SectionTitle
                eyebrow="MAINTENANCE & REPAIR LOG"
                title={`Service History (${history.length})`}
              />

              {history.length === 0 ? (
                <EmptyState
                  icon="history"
                  title="No service history yet"
                  copy="No service cases have been recorded for this machine yet."
                  action={
                    <Button
                      label="Create Service Case"
                      icon="plus"
                      small
                      onPress={() => setCreatingCase(true)}
                    />
                  }
                />
              ) : (
                <View style={{ gap: 12 }}>
                  {history.map((c) => {
                    const canOpenCase =
                      user.role === "manager" ||
                      user.role === "senior" ||
                      (user.role === "technician" && c.technician_id === user.id);

                    return (
                      <View key={c.id} style={local.caseCard}>
                        <View style={local.rowBetween}>
                          <View style={{ flex: 1, minWidth: 160 }}>
                            <Text style={local.itemTitle}>
                              {c.case_number} · {c.actual_diagnosis || "Service Case"}
                            </Text>
                            <Text style={local.sub}>
                              Opened {formatDisplayDate(c.created_at)}
                              {c.resolved_at ? ` · Resolved ${formatDisplayDate(c.resolved_at)}` : ""}
                              {c.technician_name ? ` · Tech: ${c.technician_name}` : ""}
                            </Text>
                          </View>
                          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                            <Status label={c.priority} color={statusColor(c.priority, colors)} />
                            <Status label={c.status} color={statusColor(c.status, colors)} />
                          </View>
                        </View>

                        <Text style={[local.body, { marginTop: 8 }]}>{c.problem_description}</Text>

                        {(c.repair_performed || c.parts_used || c.reviewed_by) && (
                          <View style={local.repairBox}>
                            {c.repair_performed ? (
                              <Text style={local.metaLine}>Repair Action: {c.repair_performed}</Text>
                            ) : null}
                            {c.parts_used ? (
                              <Text style={local.metaLine}>Parts Used: {c.parts_used}</Text>
                            ) : null}
                            {c.resolution_minutes ? (
                              <Text style={local.metaLine}>Duration: {c.resolution_minutes} min</Text>
                            ) : null}
                            {c.reviewed_by ? (
                              <Text style={local.metaLine}>Verified By: {c.reviewed_by}</Text>
                            ) : null}
                          </View>
                        )}

                        {(c.findings || []).length > 0 && (
                          <View style={local.subSection}>
                            <Text style={shared.formEyebrow}>
                              TECHNICIAN FINDINGS ({c.findings!.length})
                            </Text>
                            {c.findings!.map((f) => (
                              <View key={f.id} style={local.findingRow}>
                                <Status label={f.severity} color={statusColor(f.severity, colors)} />
                                <Text style={[local.metaLine, { flex: 1 }]}>
                                  {f.finding}
                                  {f.author_name ? ` — ${f.author_name}` : ""}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}

                        {(c.repair_actions || []).length > 0 && (
                          <View style={local.subSection}>
                            <Text style={shared.formEyebrow}>
                              REPAIR LOGS ({c.repair_actions!.length})
                            </Text>
                            {c.repair_actions!.map((a) => (
                              <Text key={a.id} style={local.metaLine}>
                                • {a.action_taken}
                                {a.parts_replaced ? ` (Parts: ${a.parts_replaced})` : ""}
                                {a.duration_minutes ? ` · ${a.duration_minutes} min` : ""}
                              </Text>
                            ))}
                          </View>
                        )}

                        {canOpenCase && (
                          <View style={{ marginTop: 10, alignItems: "flex-start" }}>
                            <Button
                              label="Open Full Case"
                              icon="open-in-new"
                              secondary
                              small
                              onPress={() => onOpenCase(c.id)}
                            />
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={shared.eyebrow}>STAFF QR PASSPORT</Text>
          <Text style={local.title}>Equipment Passport Directory</Text>
          <Text style={local.sub}>
            Scan a physical machine QR code or select a unit to inspect its passport, printable label, and service history.
          </Text>
        </View>
        <View style={local.btnRow}>
          <Button
            label="Scan QR Code"
            icon="qrcode-scan"
            small
            onPress={() => setViewMode("scanner")}
            testID="open-qr-scanner-button"
          />
        </View>
      </View>

      {error ? <ErrorBanner message={error} /> : null}

      <Card>
        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by QR ID (SVP-...), equipment name, brand, model, serial, or site..."
        />
        <View style={[shared.chipWrap, { marginTop: 12 }]}>
          <Chip
            label={`All (${directory.length})`}
            active={categoryFilter === ""}
            onPress={() => setCategoryFilter("")}
          />
          {categories.slice(0, 7).map((cat) => (
            <Chip
              key={cat.id}
              label={cat.name}
              active={categoryFilter === cat.id}
              onPress={() => setCategoryFilter(cat.id)}
            />
          ))}
        </View>
      </Card>

      {busy && directory.length === 0 ? (
        <Loading label="Loading Equipment Passports..." />
      ) : filteredDirectory.length === 0 ? (
        <EmptyState
          icon="qrcode"
          title="No matching equipment passports"
          copy={
            directory.length === 0
              ? "No equipment has been registered yet."
              : "Adjust your search query or category filter."
          }
        />
      ) : (
        <View style={isTablet ? local.cardGrid : local.stack}>
          {filteredDirectory.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => openPassportByEquipment(item.id)}
              style={({ hovered }: any) => [
                isTablet && local.gridItem,
                hovered && { opacity: 0.96 },
              ]}
            >
              <Card style={{ height: "100%" }}>
                <View style={local.rowBetween}>
                  <View style={local.qrBadge}>
                    <Icon name="qrcode" size={14} color={colors.orange} />
                    <Text style={local.qrBadgeText} numberOfLines={1}>
                      {item.qr_identity}
                    </Text>
                  </View>
                  <Status
                    label={item.status}
                    color={passportStatusColor(item.status, colors)}
                  />
                </View>

                <Text style={[local.itemTitle, { marginTop: 10 }]}>{item.name}</Text>
                <Text style={local.sub}>
                  {item.category_name} · {item.model || "No model"}
                </Text>

                <View style={local.metaGrid}>
                  <Text style={local.metaLine}>Serial: {item.serial_number || "Not recorded"}</Text>
                  <Text style={local.metaLine}>Customer: {item.customer_name || "Unknown"}</Text>
                  <Text style={local.metaLine}>Site: {item.location || "Not recorded"}</Text>
                </View>

                <View style={local.cardFooter}>
                  <Text style={local.footerStat}>
                    {item.total_cases} case{item.total_cases === 1 ? "" : "s"}
                    {item.open_cases > 0 ? ` (${item.open_cases} active)` : ""}
                  </Text>
                  <Text style={local.footerLink}>Open Passport →</Text>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function SpecRow({
  label,
  value,
  monospace = false,
}: {
  label: string;
  value: string;
  monospace?: boolean;
}) {
  const local = useThemedStyles(createLocalStyles);
  return (
    <View style={local.specRow}>
      <Text style={local.specLabel}>{label}</Text>
      <Text style={[local.specValue, monospace && local.specMono]} selectable>
        {value}
      </Text>
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  return {
    page: {
      gap: 16,
      paddingBottom: 28,
    },
    toolbarCard: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      gap: 12,
      backgroundColor: colors.panel,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    kpiRow: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 12,
    },
    splitGrid: {
      flexDirection: "row" as const,
      gap: 16,
      alignItems: "flex-start" as const,
    },
    stack: {
      gap: 16,
    },
    cardGrid: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 14,
    },
    gridItem: {
      width: "48.8%" as any,
      minWidth: 280,
    },
    rowBetween: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      gap: 10,
    },
    btnRow: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 8,
    },
    title: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800" as const,
      marginTop: 2,
    },
    itemTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800" as const,
    },
    sub: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 2,
    },
    body: {
      color: colors.soft,
      fontSize: 13,
      lineHeight: 19,
    },
    metaGrid: {
      marginTop: 10,
      gap: 3,
    },
    metaLine: {
      color: colors.soft,
      fontSize: 12,
      lineHeight: 17,
    },
    specList: {
      marginTop: 12,
      gap: 8,
    },
    specRow: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      paddingTop: 8,
    },
    specLabel: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "700" as const,
    },
    specValue: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "600" as const,
      textAlign: "right" as const,
      flex: 1,
    },
    specMono: {
      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
      fontSize: 11,
      color: colors.orangeText,
    },
    qrCenterBox: {
      alignItems: "center" as const,
      justifyContent: "center" as const,
      paddingVertical: 16,
      gap: 10,
    },
    qrCodeText: {
      color: colors.text,
      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
      fontSize: 12,
      fontWeight: "700" as const,
    },
    qrActionsRow: {
      flexDirection: "row" as const,
      gap: 10,
      marginTop: 8,
    },
    printableLabelCard: {
      marginTop: 14,
      marginBottom: 8,
      padding: 14,
      borderRadius: 12,
      backgroundColor: "#FFFFFF",
      borderWidth: 2,
      borderColor: "#0F172A",
      gap: 10,
    },
    printableHeader: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      borderBottomWidth: 1,
      borderBottomColor: "#E2E8F0",
      paddingBottom: 6,
    },
    printableBrand: {
      color: "#EA580C",
      fontSize: 12,
      fontWeight: "900" as const,
      letterSpacing: 1,
    },
    printableTag: {
      color: "#475569",
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 0.6,
    },
    printableBody: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      alignItems: "center" as const,
      gap: 12,
    },
    printableEqName: {
      color: "#0F172A",
      fontSize: 15,
      fontWeight: "800" as const,
    },
    printableMeta: {
      color: "#334155",
      fontSize: 11,
      fontWeight: "600" as const,
    },
    printableTokenBox: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: "#F8FAFC",
      borderWidth: 1,
      borderColor: "#E2E8F0",
    },
    printableTokenText: {
      color: "#0F172A",
      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
      fontSize: 11,
      fontWeight: "700" as const,
    },
    printableInstruction: {
      color: "#475569",
      fontSize: 10,
      lineHeight: 14,
    },
    lockedAssetPill: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      marginTop: 8,
      padding: 10,
      borderRadius: 10,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
    },
    lockedAssetText: {
      color: colors.orangeText,
      fontSize: 12,
      fontWeight: "600" as const,
      flex: 1,
    },
    checkRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      marginBottom: 14,
    },
    inlineActionBanner: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    caseCard: {
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    repairBox: {
      marginTop: 10,
      padding: 10,
      borderRadius: 8,
      backgroundColor: colors.panel,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      gap: 4,
    },
    subSection: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      gap: 6,
    },
    findingRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
    },
    qrBadge: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      maxWidth: "60%" as any,
    },
    qrBadgeText: {
      color: colors.orangeText,
      fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
      fontSize: 10,
      fontWeight: "700" as const,
    },
    cardFooter: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    footerStat: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "700" as const,
    },
    footerLink: {
      color: colors.orangeText,
      fontSize: 12,
      fontWeight: "800" as const,
    },
  };
}
