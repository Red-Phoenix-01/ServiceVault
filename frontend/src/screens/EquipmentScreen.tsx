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

type Mode = "list" | "form" | "detail";

export function EquipmentScreen({
  user,
  categories,
  onRequestService,
  onAskAssistant,
  onOpenCase,
}: {
  user: User;
  categories: EquipmentCategory[];
  onRequestService: (eq: EquipmentItem) => void;
  onAskAssistant: (eq: EquipmentItem) => void;
  onOpenCase: (caseId: string) => void;
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const isTablet = width >= 680;

  const [mode, setMode] = useState<Mode>("list");
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [selected, setSelected] = useState<EquipmentItem | null>(null);
  const [historyCases, setHistoryCases] = useState<ServiceCaseItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [categoryId, setCategoryId] = useState(categories[0]?.id || "hvac");
  const [equipmentType, setEquipmentType] = useState(categories[0]?.equipment_types?.[0] || "Split AC");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [installationDate, setInstallationDate] = useState("");
  const [warrantyInfo, setWarrantyInfo] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadEquipment();
  }, []);

  async function loadEquipment() {
    setBusy(true);
    setError("");
    try {
      const res = await api.equipmentList();
      setItems(res.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openNewForm() {
    const firstCat = categories[0];
    setEditingId(null);
    setCategoryId(firstCat?.id || "hvac");
    setEquipmentType(firstCat?.equipment_types?.[0] || "Split AC");
    setBrand("");
    setModel("");
    setSerialNumber("");
    setPurchaseDate("");
    setInstallationDate("");
    setWarrantyInfo("");
    setLocation("");
    setDescription("");
    setError("");
    setSuccess("");
    setMode("form");
  }

  function openEditForm(eq: EquipmentItem) {
    setEditingId(eq.id);
    setCategoryId(eq.category_id);
    setEquipmentType(eq.equipment_type);
    setBrand(eq.brand || "");
    setModel(eq.model || "");
    setSerialNumber(eq.serial_number || "");
    setPurchaseDate(eq.purchase_date || "");
    setInstallationDate(eq.installation_date || "");
    setWarrantyInfo(eq.warranty_info || "");
    setLocation(eq.location || "");
    setDescription(eq.description || "");
    setError("");
    setSuccess("");
    setMode("form");
  }

  async function openDetail(eq: EquipmentItem) {
    setSelected(eq);
    setMode("detail");
    setBusy(true);
    setError("");
    try {
      const res = await api.equipmentHistory(eq.id);
      setSelected(res.equipment);
      setHistoryCases(res.cases || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function selectCategory(cat: EquipmentCategory) {
    setCategoryId(cat.id);
    if (cat.equipment_types?.length) {
      setEquipmentType(cat.equipment_types[0]);
    }
  }

  async function saveEquipment() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        category_id: categoryId,
        equipment_type: equipmentType.trim(),
        brand: brand.trim(),
        model: model.trim() || undefined,
        serial_number: serialNumber.trim() || undefined,
        purchase_date: purchaseDate.trim() || undefined,
        installation_date: installationDate.trim() || undefined,
        warranty_info: warrantyInfo.trim() || undefined,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
      };
      if (editingId) {
        await api.equipmentUpdate(editingId, payload);
        setSuccess("Equipment updated.");
      } else {
        await api.equipmentCreate(payload);
        setSuccess("Equipment registered.");
      }
      await loadEquipment();
      setMode("list");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((eq) => {
      if (categoryFilter && eq.category_id !== categoryFilter) return false;
      if (!q) return true;
      return [
        eq.brand,
        eq.equipment_type,
        eq.model,
        eq.serial_number,
        eq.location,
        eq.category_name,
        eq.owner_name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [items, searchQuery, categoryFilter]);

  const totalServiceCases = useMemo(
    () => items.reduce((acc, eq) => acc + (eq.service_count ?? 0), 0),
    [items]
  );

  const activeCategory = categories.find((c) => c.id === categoryId);

  if (mode === "form") {
    return (
      <View style={local.page}>
        <BackTitle
          title={editingId ? "Edit equipment" : "Register equipment"}
          copy="Configure multi-service asset metadata, serial tracking, and warranty coverage."
          onBack={() => setMode("list")}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <View style={isDesktop ? local.splitGrid : local.stack}>
          <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
            <Card>
              <Text style={shared.formEyebrow}>1. SERVICE CATEGORY & TYPE</Text>
              <View style={shared.chipWrap}>
                {categories.map((cat) => (
                  <Chip
                    key={cat.id}
                    label={cat.name}
                    active={categoryId === cat.id}
                    onPress={() => selectCategory(cat)}
                  />
                ))}
              </View>
              {activeCategory?.coverage_note ? (
                <View style={[shared.notice, { marginTop: 12 }]}>
                  <Icon name="information-outline" size={16} color={colors.blue} />
                  <Text style={shared.noticeText}>{activeCategory.coverage_note}</Text>
                </View>
              ) : null}

              <Text style={[shared.formEyebrow, { marginTop: 16 }]}>EQUIPMENT TYPE</Text>
              {activeCategory?.equipment_types?.length ? (
                <View style={[shared.chipWrap, { marginBottom: 14 }]}>
                  {activeCategory.equipment_types.map((t) => (
                    <Chip key={t} label={t} active={equipmentType === t} onPress={() => setEquipmentType(t)} />
                  ))}
                </View>
              ) : null}
              <Field
                label="EQUIPMENT TYPE (CUSTOM OR SELECTED) *"
                value={equipmentType}
                onChangeText={setEquipmentType}
                placeholder="e.g. Split AC, Refrigerator, Pump"
              />
            </Card>

            <Card>
              <Text style={shared.formEyebrow}>2. HARDWARE IDENTIFICATION & SITE DETAILS</Text>
              <View style={isTablet ? local.twoColForm : undefined}>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="MANUFACTURER / BRAND *" value={brand} onChangeText={setBrand} placeholder="e.g. LG, Daikin, Bosch" />
                </View>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="MODEL" value={model} onChangeText={setModel} placeholder="e.g. LS-Q18" />
                </View>
              </View>
              <View style={isTablet ? local.twoColForm : undefined}>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="SERIAL NUMBER" value={serialNumber} onChangeText={setSerialNumber} placeholder="Serial number" />
                </View>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="LOCATION" value={location} onChangeText={setLocation} placeholder="e.g. Living Room, Plant Floor B" />
                </View>
              </View>
              <View style={isTablet ? local.twoColForm : undefined}>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="PURCHASE DATE" value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" />
                </View>
                <View style={isTablet ? { flex: 1 } : undefined}>
                  <Field label="INSTALLATION DATE" value={installationDate} onChangeText={setInstallationDate} placeholder="YYYY-MM-DD" />
                </View>
              </View>
              <Field label="WARRANTY DETAILS" value={warrantyInfo} onChangeText={setWarrantyInfo} placeholder="e.g. 5-year compressor warranty" />
              <Field label="ADDITIONAL NOTES" value={description} onChangeText={setDescription} multiline placeholder="Capacity, voltage, or site notes" />
            </Card>
          </View>

          <View style={isDesktop ? { flex: 4, gap: 16 } : local.stack}>
            <Card accent>
              <Text style={shared.formEyebrow}>ASSET SUMMARY</Text>
              <Text style={local.title}>{brand || "New"} {equipmentType || "Equipment"}</Text>
              <Text style={local.sub}>{activeCategory?.name || categoryId}</Text>
              <View style={local.metaGrid}>
                <Text style={local.metaLine}>Model: {model || "Not specified"}</Text>
                <Text style={local.metaLine}>Serial: {serialNumber || "Not specified"}</Text>
                <Text style={local.metaLine}>Location: {location || "Not specified"}</Text>
              </View>
              <View style={{ marginTop: 16, gap: 8 }}>
                <Button
                  label={busy ? "Saving..." : editingId ? "Save Changes" : "Register Equipment"}
                  icon="content-save-outline"
                  onPress={saveEquipment}
                  disabled={busy || !brand.trim() || !equipmentType.trim()}
                />
                <Button label="Cancel" secondary onPress={() => setMode("list")} disabled={busy} />
              </View>
            </Card>
          </View>
        </View>
      </View>
    );
  }

  if (mode === "detail" && selected) {
    const canEdit = user.role === "manager" || selected.owner_id === user.id;
    return (
      <View style={local.page}>
        <BackTitle
          title={`${selected.brand} ${selected.equipment_type}`}
          copy={`${selected.category_name || selected.category_id} · ${selected.model || "Model N/A"}`}
          onBack={() => setMode("list")}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <View style={isDesktop ? local.splitGrid : local.stack}>
          {/* Left Asset Specifications */}
          <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
            <Card accent>
              <View style={local.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={shared.formEyebrow}>REGISTERED ASSET</Text>
                  <Text style={local.title}>{selected.brand} {selected.equipment_type}</Text>
                  <Text style={local.sub}>Owner: {selected.owner_name || "You"}</Text>
                </View>
                <Status
                  label={selected.diagnostic_coverage || "ACTIVE"}
                  color={statusColor(selected.diagnostic_coverage || "", colors)}
                />
              </View>

              <View style={local.specList}>
                <SpecRow label="Category" value={selected.category_name || selected.category_id} />
                <SpecRow label="Model" value={selected.model || "N/A"} />
                <SpecRow label="Serial Number" value={selected.serial_number || "N/A"} />
                <SpecRow label="Location" value={selected.location || "N/A"} />
                <SpecRow label="Purchase Date" value={selected.purchase_date || "N/A"} />
                <SpecRow label="Installed" value={selected.installation_date || "N/A"} />
                <SpecRow label="Warranty" value={selected.warranty_info || "Not recorded"} />
              </View>
              {selected.description ? (
                <Text style={[local.metaLine, { marginTop: 10 }]}>Notes: {selected.description}</Text>
              ) : null}
            </Card>

            <Card>
              <Text style={shared.formEyebrow}>QUICK ACTIONS</Text>
              <View style={{ gap: 8 }}>
                <Button label="Request Maintenance Service" icon="wrench-outline" onPress={() => onRequestService(selected)} />
                <Button label="Ask AI Troubleshooting" icon="robot-outline" secondary onPress={() => onAskAssistant(selected)} />
                {canEdit && (
                  <Button label="Edit Equipment Details" icon="pencil-outline" secondary onPress={() => openEditForm(selected)} />
                )}
              </View>
            </Card>
          </View>

          {/* Right Maintenance History */}
          <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
            <Card>
              <SectionTitle eyebrow="MAINTENANCE RECORD" title={`Service History (${historyCases.length})`} />
              {busy ? (
                <Loading label="Loading service history..." />
              ) : historyCases.length === 0 ? (
                <EmptyState
                  icon="history"
                  title="No service history"
                  copy="No service requests have been logged for this unit yet."
                  action={<Button label="Request Service" icon="plus" small onPress={() => onRequestService(selected)} />}
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {historyCases.map((c) => (
                    <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                      {({ hovered }: any) => (
                        <View style={[local.innerCard, hovered && local.innerCardHover]}>
                          <View style={local.rowBetween}>
                            <View style={{ flex: 1 }}>
                              <Text style={local.itemTitle}>{c.case_number} · {c.actual_diagnosis || "Service Request"}</Text>
                              <Text style={local.sub}>{c.problem_description}</Text>
                              {c.repair_performed ? (
                                <Text style={[local.metaLine, { marginTop: 6 }]}>Resolution: {c.repair_performed}</Text>
                              ) : null}
                            </View>
                            <Status label={c.status} color={statusColor(c.status, colors)} />
                          </View>
                        </View>
                      )}
                    </Pressable>
                  ))}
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
      {/* Top Toolbar */}
      <View style={local.toolbarCard}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Text style={shared.eyebrow}>EQUIPMENT VAULT</Text>
          <Text style={local.title}>{user.role === "customer" ? "Registered Equipment" : "Customer Equipment Directory"}</Text>
        </View>
        <Button label="Register Equipment" icon="plus" small onPress={openNewForm} />
      </View>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      {/* KPI Strip */}
      <View style={local.kpiRow}>
        <KPIStatCard label="Total Assets" value={items.length} subtitle="Registered units" icon="devices" tone="blue" />
        <KPIStatCard
          label="Categories"
          value={new Set(items.map((i) => i.category_id)).size}
          subtitle="Active service domains"
          icon="shape-outline"
          tone="orange"
        />
        <KPIStatCard
          label="Logged Cases"
          value={totalServiceCases}
          subtitle="Cumulative service history"
          icon="wrench-outline"
          tone="green"
        />
      </View>

      {/* Search & Filter Bar */}
      <Card>
        <View style={local.filterBar}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <SearchInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search brand, type, model, serial, or location..."
            />
          </View>
        </View>
        <View style={[shared.chipWrap, { marginTop: 12 }]}>
          <Chip label={`All (${items.length})`} active={categoryFilter === ""} onPress={() => setCategoryFilter("")} />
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

      {/* Table / List */}
      {busy && items.length === 0 ? (
        <Loading label="Loading equipment..." />
      ) : filteredItems.length === 0 ? (
        <Card>
          <EmptyState
            icon="devices"
            title={items.length === 0 ? "No equipment registered" : "No matching equipment"}
            copy={
              items.length === 0
                ? "Add your HVAC, appliance, electrical, industrial, or IT assets to track maintenance."
                : "Try adjusting your search or category filter."
            }
            action={
              items.length === 0 ? (
                <Button label="Register Equipment" icon="plus" onPress={openNewForm} />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {isTablet && (
            <View style={local.tableHeader}>
              <Text style={[local.th, { flex: 1.8 }]}>EQUIPMENT</Text>
              <Text style={[local.th, { flex: 1.2 }]}>CATEGORY</Text>
              <Text style={[local.th, { flex: 1.4 }]}>LOCATION & WARRANTY</Text>
              <Text style={[local.th, { width: 100 }]}>CASES</Text>
              <Text style={[local.th, { width: 32 }]} />
            </View>
          )}
          {filteredItems.map((eq, idx) => (
            <Pressable
              key={eq.id}
              onPress={() => openDetail(eq)}
              style={({ hovered }: any) => [
                local.tableRow,
                idx === 0 && !isTablet && { borderTopWidth: 0 },
                hovered && local.tableRowHover,
              ]}
            >
              {isTablet ? (
                <>
                  <View style={{ flex: 1.8, minWidth: 0 }}>
                    <Text style={local.itemTitle} numberOfLines={1}>{eq.brand} {eq.equipment_type}</Text>
                    <Text style={local.sub} numberOfLines={1}>
                      {eq.model || "No model"} {eq.serial_number ? `· S/N ${eq.serial_number}` : ""}
                    </Text>
                  </View>
                  <View style={{ flex: 1.2, minWidth: 0 }}>
                    <Text style={local.metaLine} numberOfLines={1}>{eq.category_name || eq.category_id}</Text>
                    {eq.owner_name && user.role !== "customer" ? (
                      <Text style={local.sub} numberOfLines={1}>{eq.owner_name}</Text>
                    ) : null}
                  </View>
                  <View style={{ flex: 1.4, minWidth: 0 }}>
                    <Text style={local.metaLine} numberOfLines={1}>{eq.location || "Site not set"}</Text>
                    {eq.warranty_info ? (
                      <Text style={local.sub} numberOfLines={1}>{eq.warranty_info}</Text>
                    ) : null}
                  </View>
                  <View style={{ width: 100, alignItems: "flex-start" }}>
                    <Status label={`${eq.service_count ?? 0} cases`} color={colors.blue} />
                  </View>
                  <View style={{ width: 32, alignItems: "flex-end" }}>
                    <Icon name="chevron-right" size={18} color={colors.muted} />
                  </View>
                </>
              ) : (
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{eq.brand} {eq.equipment_type}</Text>
                      <Text style={local.sub}>
                        {eq.category_name} · {eq.model || "Model N/A"} {eq.location ? `· ${eq.location}` : ""}
                      </Text>
                    </View>
                    <Status label={`${eq.service_count ?? 0} cases`} color={colors.blue} />
                  </View>
                  {eq.warranty_info ? <Text style={local.metaLine}>{eq.warranty_info}</Text> : null}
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
    kpiRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 12 },
    filterBar: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10 },
    twoColForm: { flexDirection: "row" as const, gap: 14 },
    rowBetween: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "flex-start" as const, gap: 10 },
    title: { color: colors.text, fontSize: 19, fontWeight: "900" as const, letterSpacing: -0.4 },
    itemTitle: { color: colors.text, fontSize: 14, fontWeight: "800" as const },
    sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
    metaGrid: { marginTop: 12, gap: 4, borderTopWidth: 1, borderTopColor: colors.orangeBorder, paddingTop: 10 },
    metaLine: { color: colors.soft, fontSize: 12, lineHeight: 17 },
    specList: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.orangeBorder },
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
    innerCard: {
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      ...webPointer,
    },
    innerCardHover: { borderColor: colors.orangeBorder, backgroundColor: colors.surfaceHover },
  };
}
