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
  const [mode, setMode] = useState<Mode>("list");
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [selected, setSelected] = useState<EquipmentItem | null>(null);
  const [historyCases, setHistoryCases] = useState<ServiceCaseItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  const activeCategory = categories.find((c) => c.id === categoryId);

  if (mode === "form") {
    return (
      <View style={styles.rowGap}>
        <BackTitle
          title={editingId ? "Edit equipment" : "Register equipment"}
          copy="Configure multi-service equipment details."
          onBack={() => setMode("list")}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <Card>
          <Text style={styles.formEyebrow}>SERVICE CATEGORY</Text>
          <View style={styles.chipWrap}>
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
            <View style={[styles.notice, { marginTop: 12 }]}>
              <Icon name="information-outline" size={16} color={C.blue} />
              <Text style={styles.noticeText}>{activeCategory.coverage_note}</Text>
            </View>
          ) : null}

          <Text style={[styles.formEyebrow, { marginTop: 16 }]}>EQUIPMENT TYPE</Text>
          {activeCategory?.equipment_types?.length ? (
            <View style={[styles.chipWrap, { marginBottom: 14 }]}>
              {activeCategory.equipment_types.map((t) => (
                <Chip key={t} label={t} active={equipmentType === t} onPress={() => setEquipmentType(t)} />
              ))}
            </View>
          ) : null}
          <Field
            label="EQUIPMENT TYPE (CUSTOM OR SELECTED)"
            value={equipmentType}
            onChangeText={setEquipmentType}
            placeholder="e.g. Split AC, Refrigerator, Pump"
          />
          <Field label="MANUFACTURER / BRAND *" value={brand} onChangeText={setBrand} placeholder="e.g. LG, Daikin, Bosch" />
          <Field label="MODEL" value={model} onChangeText={setModel} placeholder="e.g. LS-Q18" />
          <Field label="SERIAL NUMBER" value={serialNumber} onChangeText={setSerialNumber} placeholder="Serial number" />
          <Field label="PURCHASE DATE" value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" />
          <Field label="INSTALLATION DATE" value={installationDate} onChangeText={setInstallationDate} placeholder="YYYY-MM-DD" />
          <Field label="WARRANTY DETAILS" value={warrantyInfo} onChangeText={setWarrantyInfo} placeholder="e.g. 5-year compressor warranty" />
          <Field label="LOCATION" value={location} onChangeText={setLocation} placeholder="e.g. Living Room, Plant Floor B" />
          <Field label="ADDITIONAL NOTES" value={description} onChangeText={setDescription} multiline placeholder="Capacity, voltage, or site notes" />
        </Card>

        <Button
          label={busy ? "Saving..." : editingId ? "Save Changes" : "Register Equipment"}
          icon="content-save-outline"
          onPress={saveEquipment}
          disabled={busy || !brand.trim() || !equipmentType.trim()}
        />
      </View>
    );
  }

  if (mode === "detail" && selected) {
    const canEdit = user.role === "manager" || selected.owner_id === user.id;
    return (
      <View style={styles.rowGap}>
        <BackTitle
          title={`${selected.brand} ${selected.equipment_type}`}
          copy={selected.category_name || selected.category_id}
          onBack={() => setMode("list")}
        />
        {error ? <ErrorBanner message={error} /> : null}

        <Card accent>
          <View style={local.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={local.title}>{selected.brand} · {selected.model || "Model N/A"}</Text>
              <Text style={local.sub}>Owner: {selected.owner_name || "You"}</Text>
            </View>
            <Status
              label={selected.diagnostic_coverage || "ACTIVE"}
              color={statusColor(selected.diagnostic_coverage || "")}
            />
          </View>
          <View style={local.metaGrid}>
            {selected.serial_number ? <Text style={local.metaLine}>Serial: {selected.serial_number}</Text> : null}
            {selected.purchase_date ? <Text style={local.metaLine}>Purchased: {selected.purchase_date}</Text> : null}
            {selected.installation_date ? <Text style={local.metaLine}>Installed: {selected.installation_date}</Text> : null}
            {selected.warranty_info ? <Text style={local.metaLine}>Warranty: {selected.warranty_info}</Text> : null}
            {selected.location ? <Text style={local.metaLine}>Location: {selected.location}</Text> : null}
            {selected.description ? <Text style={local.metaLine}>Notes: {selected.description}</Text> : null}
          </View>
        </Card>

        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button label="Request Service" icon="wrench-outline" onPress={() => onRequestService(selected)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Ask AI Help" icon="robot-outline" secondary onPress={() => onAskAssistant(selected)} />
          </View>
        </View>
        {canEdit && (
          <Button label="Edit Equipment Details" icon="pencil-outline" secondary onPress={() => openEditForm(selected)} />
        )}

        <SectionTitle eyebrow="MAINTENANCE RECORD" title={`Service history (${historyCases.length})`} />
        {busy ? (
          <Loading label="Loading service history..." />
        ) : historyCases.length === 0 ? (
          <Card>
            <EmptyState icon="history" title="No service history" copy="No service requests have been logged for this unit yet." />
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {historyCases.map((c) => (
              <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                <Card>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{c.case_number} · {c.actual_diagnosis || "Service Request"}</Text>
                      <Text style={local.sub}>{c.problem_description}</Text>
                      {c.repair_performed ? <Text style={local.metaLine}>Resolution: {c.repair_performed}</Text> : null}
                    </View>
                    <Status label={c.status} color={statusColor(c.status)} />
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.rowGap}>
      <SectionTitle
        eyebrow="EQUIPMENT VAULT"
        title={user.role === "customer" ? "Your Equipment" : "Customer Equipment"}
        action={<Button label="Register" icon="plus" small onPress={openNewForm} />}
      />
      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      {busy && items.length === 0 ? (
        <Loading label="Loading equipment..." />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon="devices"
            title="No equipment registered"
            copy="Add your HVAC, appliance, electrical, industrial, or IT assets to track maintenance."
            action={<Button label="Register Equipment" icon="plus" onPress={openNewForm} />}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((eq) => (
            <Pressable key={eq.id} onPress={() => openDetail(eq)}>
              <Card>
                <View style={local.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.itemTitle}>{eq.brand} {eq.equipment_type}</Text>
                    <Text style={local.sub}>
                      {eq.category_name} · {eq.model || "Model N/A"} {eq.location ? `· ${eq.location}` : ""}
                    </Text>
                    {eq.warranty_info ? <Text style={local.metaLine}>{eq.warranty_info}</Text> : null}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <Status label={`${eq.service_count ?? 0} cases`} color={C.blue} />
                    <Icon name="chevron-right" size={18} color={C.muted} />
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
  title: { color: C.text, fontSize: 17, fontWeight: "900" },
  itemTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  sub: { color: C.muted, fontSize: 12, marginTop: 4 },
  metaGrid: { marginTop: 12, gap: 4, borderTopWidth: 1, borderTopColor: "rgba(249,115,22,0.22)", paddingTop: 10 },
  metaLine: { color: C.soft, fontSize: 12, lineHeight: 17 },
});
