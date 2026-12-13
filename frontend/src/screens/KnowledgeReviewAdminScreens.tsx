import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/servicevault";
import type { EquipmentCategory, KnowledgeArticleItem, NotificationItem, ServiceCaseItem, User } from "@/src/types";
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
  Metric,
  SectionTitle,
  Status,
  SuccessBanner,
  statusColor,
  styles,
} from "@/src/components";

export function KnowledgeScreen({
  user,
  categories,
}: {
  user: User;
  categories: EquipmentCategory[];
}) {
  const [data, setData] = useState<any>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const [artCategory, setArtCategory] = useState(categories[0]?.id || "hvac");
  const [artTitle, setArtTitle] = useState("");
  const [artSummary, setArtSummary] = useState("");
  const [artProc, setArtProc] = useState("");
  const [artSolution, setArtSolution] = useState("");
  const [artSafety, setArtSafety] = useState("");
  const [artEquipType, setArtEquipType] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadKnowledge();
  }, [categoryFilter]);

  async function loadKnowledge(q = searchQuery) {
    setBusy(true);
    setError("");
    try {
      const res = await api.knowledge({
        category_id: categoryFilter || undefined,
        q: q.trim() || undefined,
      });
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitArticle() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.createKnowledgeArticle({
        category_id: artCategory,
        title: artTitle.trim(),
        summary: artSummary.trim(),
        diagnostic_procedure: artProc.trim() || undefined,
        repair_solution: artSolution.trim() || undefined,
        safety_warning: artSafety.trim() || undefined,
        equipment_type: artEquipType.trim() || undefined,
      });
      setSuccess(res.message);
      setCreating(false);
      setArtTitle("");
      setArtSummary("");
      setArtProc("");
      setArtSolution("");
      setArtSafety("");
      await loadKnowledge();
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
          title="Contribute knowledge"
          copy={user.role === "technician" ? "Submitted for Senior Technician approval." : "Publishes directly to the Knowledge Base."}
          onBack={() => setCreating(false)}
        />
        {error ? <ErrorBanner message={error} /> : null}
        <Card>
          <Text style={styles.formEyebrow}>CATEGORY</Text>
          <View style={[styles.chipWrap, { marginBottom: 14 }]}>
            {categories.map((cat) => (
              <Chip key={cat.id} label={cat.name} active={artCategory === cat.id} onPress={() => setArtCategory(cat.id)} />
            ))}
          </View>
          <Field label="ARTICLE TITLE *" value={artTitle} onChangeText={setArtTitle} placeholder="e.g. Split AC Capacitor Load Testing" />
          <Field label="EQUIPMENT TYPE" value={artEquipType} onChangeText={setArtEquipType} placeholder="e.g. Split AC" />
          <Field label="SUMMARY *" value={artSummary} onChangeText={setArtSummary} multiline placeholder="Problem overview and scope" />
          <Field label="DIAGNOSTIC PROCEDURE" value={artProc} onChangeText={setArtProc} multiline placeholder="Step-by-step checks" />
          <Field label="REPAIR SOLUTION" value={artSolution} onChangeText={setArtSolution} multiline placeholder="Verified repair instructions" />
          <Field label="SAFETY WARNING" value={artSafety} onChangeText={setArtSafety} placeholder="Power isolation / PPE notes" />
        </Card>
        <Button
          label={busy ? "Submitting..." : "Submit Knowledge Article"}
          icon="book-plus-outline"
          onPress={submitArticle}
          disabled={busy || !artTitle.trim() || !artSummary.trim()}
        />
      </View>
    );
  }

  const articles: KnowledgeArticleItem[] = data?.articles || [];
  const solutions: any[] = data?.solutions || [];
  const causes: any[] = data?.causes || [];

  return (
    <View style={styles.rowGap}>
      <SectionTitle
        eyebrow="ORGANIZATIONAL MEMORY"
        title="Service Knowledge Base"
        action={
          user.role !== "customer" ? (
            <Button label="Contribute" icon="plus" small onPress={() => setCreating(true)} />
          ) : undefined
        }
      />
      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <Card>
        <View style={local.searchRow}>
          <View style={{ flex: 1 }}>
            <Field label="" value={searchQuery} onChangeText={setSearchQuery} placeholder="Search articles, causes, or repairs..." />
          </View>
          <Button label="Search" icon="magnify" small onPress={() => loadKnowledge()} />
        </View>
        <View style={styles.chipWrap}>
          <Chip label="All Categories" active={categoryFilter === ""} onPress={() => setCategoryFilter("")} />
          {categories.slice(0, 6).map((cat) => (
            <Chip key={cat.id} label={cat.name} active={categoryFilter === cat.id} onPress={() => setCategoryFilter(cat.id)} />
          ))}
        </View>
      </Card>

      {busy && !data ? (
        <Loading label="Searching knowledge vault..." />
      ) : (
        <>
          <SectionTitle eyebrow="ARTICLES" title={`Published guides (${articles.length})`} />
          {articles.length === 0 ? (
            <Card>
              <EmptyState icon="book-open-variant" title="No articles found" copy="Try clearing your search or category filter." />
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {articles.map((a) => (
                <Card key={a.id}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{a.title}</Text>
                      <Text style={local.sub}>{a.category_name} {a.equipment_type ? `· ${a.equipment_type}` : ""}</Text>
                    </View>
                    <Status label={a.status} color={statusColor(a.status)} />
                  </View>
                  <Text style={local.body}>{a.summary}</Text>
                  {a.diagnostic_procedure ? <Text style={local.metaLine}>Checks: {a.diagnostic_procedure}</Text> : null}
                  {a.repair_solution ? <Text style={local.metaLine}>Solution: {a.repair_solution}</Text> : null}
                  {a.safety_warning ? (
                    <View style={[styles.warnNotice, { marginTop: 8 }]}>
                      <Icon name="alert-outline" size={15} color={C.yellow} />
                      <Text style={styles.warnNoticeText}>{a.safety_warning}</Text>
                    </View>
                  ) : null}
                </Card>
              ))}
            </View>
          )}

          <SectionTitle eyebrow="FIELD SIGNALS" title={`Verified solutions (${data?.verified_count || 0})`} />
          <View style={{ gap: 10 }}>
            {solutions.filter((s) => s.verified).slice(0, 6).map((s) => (
              <Card key={s.id}>
                <View style={local.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.body}>{s.description}</Text>
                    <Text style={local.sub}>{s.author} · {s.successful_resolutions} resolutions</Text>
                  </View>
                  <Status label="VERIFIED" color={C.green} />
                </View>
              </Card>
            ))}
          </View>

          {causes.length > 0 && (
            <>
              <SectionTitle eyebrow="DIAGNOSTIC CATALOG" title={`Causes (${causes.length})`} />
              <View style={{ gap: 10 }}>
                {causes.slice(0, 6).map((c) => (
                  <Card key={c.id}>
                    <Text style={local.itemTitle}>{c.name}</Text>
                    <Text style={local.body}>{c.failure_pattern}</Text>
                    <Text style={local.sub}>{c.compatibility}</Text>
                  </Card>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </View>
  );
}

export function ReviewScreen({
  user,
  onOpenCase,
  onReviewed,
}: {
  user: User;
  onOpenCase: (caseId: string) => void;
  onReviewed: () => void;
}) {
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadReviews();
  }, []);

  async function loadReviews() {
    setBusy(true);
    setError("");
    try {
      setData(await api.reviews());
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSolutionReview(id: string, action: string) {
    setBusy(true);
    setError("");
    try {
      await api.review(id, action);
      setSuccess(`Solution marked ${action}.`);
      await loadReviews();
      onReviewed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleArticleReview(id: string, action: string) {
    setBusy(true);
    setError("");
    try {
      await api.reviewKnowledgeArticle(id, action);
      setSuccess(`Article ${action}d.`);
      await loadReviews();
      onReviewed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (user.role !== "senior" && user.role !== "manager") {
    return (
      <Card>
        <EmptyState
          icon="shield-lock-outline"
          title="Senior Review Queue"
          copy="Only Senior Technicians and Managers can review submitted resolutions and knowledge."
        />
      </Card>
    );
  }

  if (busy && !data) return <Loading label="Loading review queue..." />;

  const pendingCases: ServiceCaseItem[] = data?.pending_cases || [];
  const pendingSolutions: any[] = data?.items || [];
  const pendingArticles: KnowledgeArticleItem[] = data?.pending_articles || [];

  return (
    <View style={styles.rowGap}>
      <SectionTitle eyebrow="QUALITY & VERIFICATION" title={`Review Queue (${data?.count || 0})`} />
      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <SectionTitle eyebrow="CASE RESOLUTIONS" title={`Pending case reviews (${pendingCases.length})`} />
      {pendingCases.length === 0 ? (
        <Card>
          <EmptyState icon="check-all" title="No pending case reviews" copy="All submitted case resolutions have been reviewed." />
        </Card>
      ) : (
        pendingCases.map((c) => (
          <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
            <Card accent>
              <View style={local.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={local.itemTitle}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                  <Text style={local.sub}>Tech: {c.technician_name || c.technician || "Assigned"}</Text>
                  <Text style={local.body}>{c.actual_diagnosis || c.problem_description}</Text>
                </View>
                <Button label="Review" icon="arrow-right" small onPress={() => onOpenCase(c.id)} />
              </View>
            </Card>
          </Pressable>
        ))
      )}

      <SectionTitle eyebrow="FIELD SOLUTIONS" title={`Pending technician signals (${pendingSolutions.length})`} />
      {pendingSolutions.length === 0 ? (
        <Card>
          <EmptyState icon="check-circle-outline" title="No pending solutions" copy="Technician solution queue is clear." />
        </Card>
      ) : (
        pendingSolutions.map((item) => (
          <Card key={item.id}>
            <Text style={local.itemTitle}>{item.description}</Text>
            <Text style={local.sub}>{item.author} · {item.equipment_category}</Text>
            <View style={local.reviewActions}>
              <Button label="Verify" icon="check" small onPress={() => handleSolutionReview(item.id, "verify")} />
              <Button label="Modify" icon="pencil-outline" secondary small onPress={() => handleSolutionReview(item.id, "modify")} />
              <Button label="Flag" icon="alert-outline" danger small onPress={() => handleSolutionReview(item.id, "unreliable")} />
            </View>
          </Card>
        ))
      )}

      <SectionTitle eyebrow="KNOWLEDGE ARTICLES" title={`Pending articles (${pendingArticles.length})`} />
      {pendingArticles.length === 0 ? (
        <Card>
          <EmptyState icon="book-check-outline" title="No pending articles" copy="No technician articles waiting approval." />
        </Card>
      ) : (
        pendingArticles.map((art) => (
          <Card key={art.id}>
            <Text style={local.itemTitle}>{art.title}</Text>
            <Text style={local.sub}>{art.category_name} · By {art.author_name}</Text>
            <Text style={local.body}>{art.summary}</Text>
            <View style={local.reviewActions}>
              <Button label="Approve & Publish" icon="check" small onPress={() => handleArticleReview(art.id, "approve")} />
              <Button label="Reject" icon="close" danger small onPress={() => handleArticleReview(art.id, "reject")} />
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

export function AdminScreen({
  user,
  categories,
  onCategoriesUpdated,
}: {
  user: User;
  categories: EquipmentCategory[];
  onCategoriesUpdated: () => void;
}) {
  const [users, setUsers] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"technician" | "senior" | "manager">("technician");
  const [inviteTitle, setInviteTitle] = useState("Field Technician");

  const [catId, setCatId] = useState("");
  const [catName, setCatName] = useState("");
  const [catTypes, setCatTypes] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadAdmin();
  }, []);

  async function loadAdmin() {
    setBusy(true);
    setError("");
    try {
      const [uRes, iRes, aRes] = await Promise.all([
        api.adminUsers(),
        api.adminInvitations(),
        api.analytics(),
      ]);
      setUsers(uRes.items || []);
      setInvitations(iRes.items || []);
      setAnalytics(aRes);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendInvite() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.adminCreateInvitation({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
        title: inviteTitle.trim(),
      });
      setSuccess(`Invite created! Share code: ${res.invitation.invite_code}`);
      setInviteName("");
      setInviteEmail("");
      await loadAdmin();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeUserRole(target: User, role: string) {
    setBusy(true);
    setError("");
    try {
      await api.adminUpdateUserRole(target.id, { role });
      setSuccess(`Updated ${target.name} to ${role.toUpperCase()}.`);
      await loadAdmin();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleUserActive(target: User) {
    setBusy(true);
    setError("");
    try {
      await api.adminUpdateUserRole(target.id, { active: !target.active });
      setSuccess(`${target.name} ${target.active ? "deactivated" : "activated"}.`);
      await loadAdmin();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory() {
    setBusy(true);
    setError("");
    try {
      await api.saveCategory({
        id: catId.trim(),
        name: catName.trim(),
        equipment_types: catTypes.split(",").map((s) => s.trim()).filter(Boolean),
        diagnostic_coverage: "TRIAGE_ONLY",
      });
      setSuccess(`Category ${catName} saved.`);
      setCatId("");
      setCatName("");
      setCatTypes("");
      onCategoriesUpdated();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (user.role !== "manager") {
    return (
      <Card>
        <EmptyState icon="shield-lock-outline" title="Manager Access Only" copy="Staff administration and operational analytics require the Manager role." />
      </Card>
    );
  }

  if (busy && !analytics) return <Loading label="Loading operations & staff..." />;

  return (
    <View style={styles.rowGap}>
      <SectionTitle eyebrow="OPERATIONS & GOVERNANCE" title="Manager Administration" />
      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      {analytics && (
        <Card>
          <Text style={styles.formEyebrow}>ANALYTICS SNAPSHOT</Text>
          <View style={styles.metricsRow}>
            <Metric value={analytics.total_cases ?? 0} label="live cases" />
            <Metric value={analytics.resolved_cases ?? 0} label="resolved" color={C.green} />
            <Metric value={`${analytics.avg_resolution_minutes ?? 0}m`} label="avg resolution" color={C.orange} />
            <Metric value={analytics.historical_reference_count ?? 0} label="seed references" color={C.blue} />
          </View>
        </Card>
      )}

      <Card>
        <Text style={styles.formEyebrow}>INVITE STAFF MEMBER</Text>
        <Field label="FULL NAME *" value={inviteName} onChangeText={setInviteName} placeholder="e.g. Kiran Patel" />
        <Field label="WORK EMAIL *" value={inviteEmail} onChangeText={setInviteEmail} placeholder="kiran@company.com" autoCapitalize="none" />
        <Field label="TITLE" value={inviteTitle} onChangeText={setInviteTitle} placeholder="Field Technician" />
        <View style={[styles.chipWrap, { marginBottom: 14 }]}>
          {(["technician", "senior", "manager"] as const).map((r) => (
            <Chip key={r} label={r.toUpperCase()} active={inviteRole === r} onPress={() => setInviteRole(r)} />
          ))}
        </View>
        <Button
          label="Generate Staff Invite Code"
          icon="account-plus-outline"
          onPress={sendInvite}
          disabled={busy || !inviteName.trim() || !inviteEmail.trim()}
        />
      </Card>

      {invitations.length > 0 && (
        <Card>
          <Text style={styles.formEyebrow}>STAFF INVITATIONS ({invitations.length})</Text>
          {invitations.slice(0, 6).map((inv) => (
            <View key={inv.id} style={local.adminRow}>
              <View style={{ flex: 1 }}>
                <Text style={local.itemTitle}>{inv.name} · {inv.role.toUpperCase()}</Text>
                <Text style={local.sub}>{inv.email} · Code: {inv.invite_code}</Text>
              </View>
              <Status label={inv.status} color={statusColor(inv.status)} />
            </View>
          ))}
        </Card>
      )}

      <Card>
        <Text style={styles.formEyebrow}>USER DIRECTORY & ROLE MANAGEMENT ({users.length})</Text>
        {users.map((u) => (
          <View key={u.id} style={local.adminRow}>
            <View style={{ flex: 1 }}>
              <Text style={local.itemTitle}>{u.name} {u.id === user.id ? "(You)" : ""}</Text>
              <Text style={local.sub}>{u.email} · {u.role.toUpperCase()} · {u.active ? "Active" : "Inactive"}</Text>
              {u.id !== user.id && u.role !== "customer" && (
                <View style={[styles.chipWrap, { marginTop: 8 }]}>
                  {(["technician", "senior", "manager"] as const).map((r) => (
                    <Chip key={r} label={r.toUpperCase()} active={u.role === r} onPress={() => changeUserRole(u, r)} />
                  ))}
                  <Chip label={u.active ? "Deactivate" : "Activate"} onPress={() => toggleUserActive(u)} />
                </View>
              )}
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={styles.formEyebrow}>ADD OR UPDATE SERVICE CATEGORY ({categories.length} ACTIVE)</Text>
        <Field label="CATEGORY ID *" value={catId} onChangeText={setCatId} placeholder="e.g. solar_power" autoCapitalize="none" />
        <Field label="CATEGORY NAME *" value={catName} onChangeText={setCatName} placeholder="e.g. Solar & Inverter Systems" />
        <Field label="EQUIPMENT TYPES (COMMA SEPARATED)" value={catTypes} onChangeText={setCatTypes} placeholder="Solar Inverter, Battery Bank" />
        <Button
          label="Save Service Category"
          icon="shape-plus-outline"
          secondary
          onPress={saveCategory}
          disabled={busy || !catId.trim() || !catName.trim()}
        />
      </Card>
    </View>
  );
}

export function NotificationsScreen({
  onBack,
  onOpenCase,
  onUnreadChanged,
}: {
  onBack: () => void;
  onOpenCase: (caseId: string) => void;
  onUnreadChanged: (unread: number) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadNotifications() {
    setBusy(true);
    setError("");
    try {
      const res = await api.notifications();
      setItems(res.items || []);
      onUnreadChanged(res.unread_count || 0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function markRead(n: NotificationItem) {
    if (!n.read) {
      await api.markNotificationRead(n.id);
      await loadNotifications();
    }
    if (n.reference_id && n.type.startsWith("CASE")) {
      onOpenCase(n.reference_id);
    }
  }

  async function markAll() {
    await api.markAllNotificationsRead();
    await loadNotifications();
  }

  return (
    <View style={styles.rowGap}>
      <BackTitle title="Notifications" copy="Case updates, assignments, and review alerts." onBack={onBack} />
      {error ? <ErrorBanner message={error} /> : null}
      {items.some((i) => !i.read) && (
        <Button label="Mark All Read" icon="check-all" secondary small onPress={markAll} />
      )}
      {busy && items.length === 0 ? (
        <Loading label="Loading notifications..." />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon="bell-outline" title="No notifications" copy="You're all caught up." />
        </Card>
      ) : (
        items.map((n) => (
          <Pressable key={n.id} onPress={() => markRead(n)}>
            <Card accent={!n.read}>
              <View style={local.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={local.itemTitle}>{n.title}</Text>
                  <Text style={local.body}>{n.message}</Text>
                </View>
                {!n.read && <Status label="NEW" color={C.orange} />}
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </View>
  );
}

const local = StyleSheet.create({
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  searchRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  itemTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  sub: { color: C.muted, fontSize: 12, marginTop: 3 },
  body: { color: C.soft, fontSize: 13, lineHeight: 19, marginTop: 5 },
  metaLine: { color: C.soft, fontSize: 12, marginTop: 6, lineHeight: 17 },
  reviewActions: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 12 },
  adminRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#232B35", flexDirection: "row", alignItems: "flex-start", gap: 10 },
});
