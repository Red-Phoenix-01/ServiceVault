import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { api } from "@/src/servicevault";
import type {
  EquipmentCategory,
  KnowledgeArticleItem,
  NotificationItem,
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
  InlineConfirm,
  KPIStatCard,
  Loading,
  ProgressBar,
  SearchInput,
  SectionTitle,
  Status,
  SuccessBanner,
  statusColor,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

export function KnowledgeScreen({
  user,
  categories,
}: {
  user: User;
  categories: EquipmentCategory[];
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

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
      <View style={local.page}>
        <BackTitle
          title="Contribute Knowledge Article"
          copy={
            user.role === "technician"
              ? "Submitted for Senior Technician approval before publishing."
              : "Publishes directly to the ServiceVault Knowledge Base."
          }
          onBack={() => setCreating(false)}
        />
        {error ? <ErrorBanner message={error} /> : null}
        <Card>
          <Text style={shared.formEyebrow}>CATEGORY</Text>
          <View style={[shared.chipWrap, { marginBottom: 14 }]}>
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
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <Button
              label={busy ? "Submitting..." : "Submit Knowledge Article"}
              icon="book-plus-outline"
              onPress={submitArticle}
              disabled={busy || !artTitle.trim() || !artSummary.trim()}
            />
            <Button label="Cancel" secondary onPress={() => setCreating(false)} disabled={busy} />
          </View>
        </Card>
      </View>
    );
  }

  const articles: KnowledgeArticleItem[] = data?.articles || [];
  const solutions: any[] = data?.solutions || [];
  const causes: any[] = data?.causes || [];
  const verifiedSolutions = solutions.filter((s) => s.verified);

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Text style={shared.eyebrow}>ORGANIZATIONAL MEMORY</Text>
          <Text style={local.title}>Service Knowledge Base</Text>
        </View>
        {user.role !== "customer" && (
          <Button label="Contribute Guide" icon="plus" small onPress={() => setCreating(true)} />
        )}
      </View>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <View style={local.kpiRow}>
        <KPIStatCard label="Published Guides" value={articles.length} subtitle="Verified procedures" icon="book-open-variant" tone="blue" />
        <KPIStatCard label="Verified Signals" value={data?.verified_count ?? verifiedSolutions.length} subtitle="Field-proven tips" icon="check-decagram-outline" tone="green" />
        <KPIStatCard label="Diagnostic Causes" value={causes.length} subtitle="Indexed failure modes" icon="stethoscope" tone="orange" />
      </View>

      <Card>
        <View style={local.searchRow}>
          <View style={{ flex: 1 }}>
            <SearchInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmit={() => loadKnowledge(searchQuery)}
              placeholder="Search articles, diagnostic causes, or verified repairs..."
            />
          </View>
          <Button label="Search" icon="magnify" small onPress={() => loadKnowledge(searchQuery)} />
        </View>
        <View style={[shared.chipWrap, { marginTop: 12 }]}>
          <Chip label="All Categories" active={categoryFilter === ""} onPress={() => setCategoryFilter("")} />
          {categories.slice(0, 7).map((cat) => (
            <Chip key={cat.id} label={cat.name} active={categoryFilter === cat.id} onPress={() => setCategoryFilter(cat.id)} />
          ))}
        </View>
      </Card>

      {busy && !data ? (
        <Loading label="Searching knowledge vault..." />
      ) : (
        <View style={isDesktop ? local.splitGrid : local.stack}>
          {/* Left: Published Knowledge Guides */}
          <View style={isDesktop ? { flex: 7, gap: 12 } : local.stack}>
            <SectionTitle eyebrow="ARTICLES" title={`Published Guides (${articles.length})`} />
            {articles.length === 0 ? (
              <Card>
                <EmptyState icon="book-open-variant" title="No articles found" copy="Try clearing your search or category filter." />
              </Card>
            ) : (
              articles.map((a) => (
                <Card key={a.id}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{a.title}</Text>
                      <Text style={local.sub}>
                        {a.category_name} {a.equipment_type ? `· ${a.equipment_type}` : ""}
                      </Text>
                    </View>
                    <Status label={a.status} color={statusColor(a.status, colors)} />
                  </View>
                  <Text style={local.body}>{a.summary}</Text>

                  {user.role !== "customer" ? (
                    <>
                      {a.diagnostic_procedure ? (
                        <View style={local.kbSection}>
                          <Text style={shared.formEyebrow}>DIAGNOSTIC PROCEDURE</Text>
                          <Text style={local.metaLine}>{a.diagnostic_procedure}</Text>
                        </View>
                      ) : null}
                      {a.repair_solution ? (
                        <View style={local.kbSection}>
                          <Text style={shared.formEyebrow}>VERIFIED REPAIR SOLUTION</Text>
                          <Text style={local.metaLine}>{a.repair_solution}</Text>
                        </View>
                      ) : null}
                    </>
                  ) : null}

                  {a.safety_warning ? (
                    <View style={[shared.warnNotice, { marginTop: 10 }]}>
                      <Icon name="shield-alert-outline" size={16} color={colors.yellow} />
                      <Text style={shared.warnNoticeText}>{a.safety_warning}</Text>
                    </View>
                  ) : null}
                </Card>
              ))
            )}
          </View>

          {/* Right: Verified Field Signals & Diagnostic Catalog */}
          <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
            <Card>
              <SectionTitle eyebrow="FIELD SIGNALS" title={`Verified Solutions (${data?.verified_count || 0})`} />
              {verifiedSolutions.length === 0 ? (
                <EmptyState icon="check-circle-outline" title="No verified solutions" copy="Verified technician insights will appear here." />
              ) : (
                <View style={{ gap: 10 }}>
                  {verifiedSolutions.slice(0, 6).map((s) => (
                    <View key={s.id} style={local.innerCard}>
                      <View style={local.rowBetween}>
                        <Text style={[local.body, { marginTop: 0, flex: 1 }]}>{s.description}</Text>
                        <Status label="VERIFIED" color={colors.green} />
                      </View>
                      <Text style={local.sub}>{s.author} · {s.successful_resolutions} resolutions</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {causes.length > 0 && (
              <Card>
                <SectionTitle eyebrow="DIAGNOSTIC CATALOG" title={`Indexed Causes (${causes.length})`} />
                <View style={{ gap: 10 }}>
                  {causes.slice(0, 6).map((c) => (
                    <View key={c.id} style={local.innerCard}>
                      <Text style={local.itemTitle}>{c.name}</Text>
                      <Text style={local.body}>{c.failure_pattern}</Text>
                      <Text style={local.sub}>{c.compatibility}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}
          </View>
        </View>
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
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<"all" | "cases" | "solutions" | "articles">("all");
  const [confirmTarget, setConfirmTarget] = useState<{ kind: "solution" | "article"; id: string; label: string } | null>(null);
  const [editingSolutionId, setEditingSolutionId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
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

  async function handleSolutionReview(id: string, action: string, editedDescription?: string) {
    setBusy(true);
    setError("");
    try {
      await api.review(id, action, "", editedDescription);
      setSuccess(`Solution marked ${action}.`);
      setConfirmTarget(null);
      setEditingSolutionId(null);
      setEditedText("");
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
      setConfirmTarget(null);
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
  const totalCount = data?.count ?? pendingCases.length + pendingSolutions.length + pendingArticles.length;

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1 }}>
          <Text style={shared.eyebrow}>QUALITY & VERIFICATION</Text>
          <Text style={local.title}>Senior Verification Queue ({totalCount})</Text>
        </View>
        <Button label="Refresh" icon="refresh" secondary small onPress={loadReviews} disabled={busy} />
      </View>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      <View style={local.kpiRow}>
        <KPIStatCard label="Pending Cases" value={pendingCases.length} subtitle="Awaiting resolution sign-off" icon="clipboard-check-outline" tone="yellow" />
        <KPIStatCard label="Field Signals" value={pendingSolutions.length} subtitle="Technician tips to verify" icon="lightbulb-on-outline" tone="orange" />
        <KPIStatCard label="Pending Articles" value={pendingArticles.length} subtitle="Knowledge guides queued" icon="book-check-outline" tone="blue" />
      </View>

      <View style={shared.chipWrap}>
        <Chip label={`All (${totalCount})`} active={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label={`Cases (${pendingCases.length})`} active={filter === "cases"} onPress={() => setFilter("cases")} />
        <Chip label={`Solutions (${pendingSolutions.length})`} active={filter === "solutions"} onPress={() => setFilter("solutions")} />
        <Chip label={`Articles (${pendingArticles.length})`} active={filter === "articles"} onPress={() => setFilter("articles")} />
      </View>

      <View style={isDesktop && filter === "all" ? local.splitGrid : local.stack}>
        {(filter === "all" || filter === "cases") && (
          <View style={isDesktop && filter === "all" ? { flex: 6, gap: 12 } : local.stack}>
            <SectionTitle eyebrow="CASE RESOLUTIONS" title={`Pending Case Reviews (${pendingCases.length})`} />
            {pendingCases.length === 0 ? (
              <Card>
                <EmptyState icon="check-all" title="No pending case reviews" copy="All submitted case resolutions have been reviewed." />
              </Card>
            ) : (
              pendingCases.map((c) => (
                <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                  {({ hovered }: any) => (
                    <Card accent style={hovered ? local.cardHover : undefined}>
                      <View style={local.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={local.itemTitle}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                          <Text style={local.sub}>Technician: {c.technician_name || c.technician || "Assigned"}</Text>
                          <Text style={local.body}>{c.actual_diagnosis || c.problem_description}</Text>
                        </View>
                        <Button label="Inspect & Review" icon="arrow-right" small onPress={() => onOpenCase(c.id)} />
                      </View>
                    </Card>
                  )}
                </Pressable>
              ))
            )}
          </View>
        )}

        {(filter === "all" || filter === "solutions" || filter === "articles") && (
          <View style={isDesktop && filter === "all" ? { flex: 6, gap: 16 } : local.stack}>
            {(filter === "all" || filter === "solutions") && (
              <View style={{ gap: 10 }}>
                <SectionTitle eyebrow="FIELD SOLUTIONS" title={`Pending Signals (${pendingSolutions.length})`} />
                {pendingSolutions.length === 0 ? (
                  <Card>
                    <EmptyState icon="check-circle-outline" title="No pending solutions" copy="Technician solution queue is clear." />
                  </Card>
                ) : (
                  pendingSolutions.map((item) => {
                    const isConfirming = confirmTarget?.kind === "solution" && confirmTarget.id === item.id;
                    const isEditing = editingSolutionId === item.id;
                    return (
                      <Card key={item.id}>
                        <Text style={local.itemTitle}>{item.description}</Text>
                        <Text style={local.sub}>{item.author} · {item.equipment_category}</Text>

                        {isEditing && (
                          <View style={{ marginTop: 10 }}>
                            <Field
                              label="REVISED SOLUTION TEXT"
                              value={editedText}
                              onChangeText={setEditedText}
                              multiline
                            />
                            <View style={local.reviewActions}>
                              <Button
                                label="Save Modification"
                                icon="content-save-outline"
                                small
                                onPress={() => handleSolutionReview(item.id, "modify", editedText)}
                                disabled={busy || !editedText.trim()}
                              />
                              <Button label="Cancel" secondary small onPress={() => setEditingSolutionId(null)} />
                            </View>
                          </View>
                        )}

                        {isConfirming ? (
                          <View style={{ marginTop: 10 }}>
                            <InlineConfirm
                              message="Flag this technician solution as unreliable?"
                              confirmLabel="Flag Unreliable"
                              busy={busy}
                              onConfirm={() => handleSolutionReview(item.id, "unreliable")}
                              onCancel={() => setConfirmTarget(null)}
                            />
                          </View>
                        ) : !isEditing ? (
                          <View style={local.reviewActions}>
                            <Button label="Verify" icon="check" small onPress={() => handleSolutionReview(item.id, "verify")} disabled={busy} />
                            <Button
                              label="Modify"
                              icon="pencil-outline"
                              secondary
                              small
                              onPress={() => {
                                setEditingSolutionId(item.id);
                                setEditedText(item.description || "");
                              }}
                              disabled={busy}
                            />
                            <Button
                              label="Flag"
                              icon="alert-outline"
                              danger
                              small
                              onPress={() => setConfirmTarget({ kind: "solution", id: item.id, label: item.description })}
                              disabled={busy}
                            />
                          </View>
                        ) : null}
                      </Card>
                    );
                  })
                )}
              </View>
            )}

            {(filter === "all" || filter === "articles") && (
              <View style={{ gap: 10 }}>
                <SectionTitle eyebrow="KNOWLEDGE ARTICLES" title={`Pending Articles (${pendingArticles.length})`} />
                {pendingArticles.length === 0 ? (
                  <Card>
                    <EmptyState icon="book-check-outline" title="No pending articles" copy="No technician articles waiting approval." />
                  </Card>
                ) : (
                  pendingArticles.map((art) => {
                    const isConfirming = confirmTarget?.kind === "article" && confirmTarget.id === art.id;
                    return (
                      <Card key={art.id}>
                        <Text style={local.itemTitle}>{art.title}</Text>
                        <Text style={local.sub}>{art.category_name} · By {art.author_name}</Text>
                        <Text style={local.body}>{art.summary}</Text>
                        {isConfirming ? (
                          <View style={{ marginTop: 10 }}>
                            <InlineConfirm
                              message={`Reject knowledge article "${art.title}"?`}
                              confirmLabel="Reject Article"
                              busy={busy}
                              onConfirm={() => handleArticleReview(art.id, "reject")}
                              onCancel={() => setConfirmTarget(null)}
                            />
                          </View>
                        ) : (
                          <View style={local.reviewActions}>
                            <Button label="Approve & Publish" icon="check" small onPress={() => handleArticleReview(art.id, "approve")} disabled={busy} />
                            <Button
                              label="Reject"
                              icon="close"
                              danger
                              small
                              onPress={() => setConfirmTarget({ kind: "article", id: art.id, label: art.title })}
                              disabled={busy}
                            />
                          </View>
                        )}
                      </Card>
                    );
                  })
                )}
              </View>
            )}
          </View>
        )}
      </View>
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
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [users, setUsers] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [userSearch, setUserSearch] = useState("");

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"technician" | "senior" | "manager">("technician");
  const [inviteTitle, setInviteTitle] = useState("Field Technician");

  const [catId, setCatId] = useState("");
  const [catName, setCatName] = useState("");
  const [catTypes, setCatTypes] = useState("");

  const [confirmDeactivate, setConfirmDeactivate] = useState<User | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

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

  async function revokeInvite(id: string) {
    setBusy(true);
    setError("");
    try {
      await api.adminRevokeInvitation(id);
      setSuccess("Staff invitation revoked.");
      setConfirmRevokeId(null);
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
      setConfirmDeactivate(null);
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

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email, u.role, u.title].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [users, userSearch]);

  if (user.role !== "manager") {
    return (
      <Card>
        <EmptyState
          icon="shield-lock-outline"
          title="Manager Access Only"
          copy="Staff administration and operational analytics require the Manager role."
        />
      </Card>
    );
  }

  if (busy && !analytics) return <Loading label="Loading operations & staff..." />;

  return (
    <View style={local.page}>
      <View style={local.toolbarCard}>
        <View style={{ flex: 1 }}>
          <Text style={shared.eyebrow}>OPERATIONS & GOVERNANCE</Text>
          <Text style={local.title}>Manager Administration</Text>
        </View>
        <Button label="Refresh" icon="refresh" secondary small onPress={loadAdmin} disabled={busy} />
      </View>

      {success ? <SuccessBanner message={success} /> : null}
      {error ? <ErrorBanner message={error} /> : null}

      {analytics && (
        <View style={local.kpiRow}>
          <KPIStatCard label="Live Cases" value={analytics.total_cases ?? 0} subtitle={`${analytics.open_cases ?? 0} open`} icon="clipboard-text-outline" />
          <KPIStatCard label="Resolved" value={analytics.resolved_cases ?? 0} subtitle={`${analytics.successful_rate ?? 0}% success`} icon="check-circle-outline" tone="green" />
          <KPIStatCard label="Avg Resolution" value={`${analytics.avg_resolution_minutes ?? 0}m`} subtitle="Mean field turnaround" icon="timer-outline" tone="orange" />
          <KPIStatCard label="KB & References" value={(analytics.published_articles ?? 0) + (analytics.historical_reference_count ?? 0)} subtitle={`${analytics.historical_reference_count ?? 0} historical cases`} icon="database-outline" tone="blue" />
        </View>
      )}

      {analytics?.status_breakdown && (
        <Card>
          <Text style={shared.formEyebrow}>CASE STATUS BREAKDOWN</Text>
          <View style={isDesktop ? { flexDirection: "row", flexWrap: "wrap", gap: 16 } : { gap: 10 }}>
            {Object.entries(analytics.status_breakdown).map(([status, count]) => (
              <View key={status} style={isDesktop ? { width: "31%" } : undefined}>
                <ProgressBar
                  label={status}
                  value={Number(count) || 0}
                  max={Math.max(1, analytics.total_cases || 1)}
                  color={statusColor(status, colors)}
                  rightText={`${count}`}
                />
              </View>
            ))}
          </View>
        </Card>
      )}

      <View style={isDesktop ? local.splitGrid : local.stack}>
        {/* Left Column: Invite Staff, Invitations, Categories */}
        <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
          <Card>
            <Text style={shared.formEyebrow}>INVITE STAFF MEMBER</Text>
            <Field label="FULL NAME *" value={inviteName} onChangeText={setInviteName} placeholder="e.g. Kiran Patel" />
            <Field label="WORK EMAIL *" value={inviteEmail} onChangeText={setInviteEmail} placeholder="kiran@company.com" autoCapitalize="none" />
            <Field label="TITLE" value={inviteTitle} onChangeText={setInviteTitle} placeholder="Field Technician" />
            <View style={[shared.chipWrap, { marginBottom: 14 }]}>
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
              <Text style={shared.formEyebrow}>STAFF INVITATIONS ({invitations.length})</Text>
              {invitations.slice(0, 8).map((inv, idx) => (
                <View key={inv.id} style={[local.adminRow, idx === 0 && { borderTopWidth: 0 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.itemTitle}>{inv.name} · {inv.role.toUpperCase()}</Text>
                    <Text style={local.sub}>{inv.email} · Code: {inv.invite_code}</Text>
                    {confirmRevokeId === inv.id && (
                      <View style={{ marginTop: 8 }}>
                        <InlineConfirm
                          message={`Revoke invite for ${inv.email}?`}
                          confirmLabel="Revoke"
                          busy={busy}
                          onConfirm={() => revokeInvite(inv.id)}
                          onCancel={() => setConfirmRevokeId(null)}
                        />
                      </View>
                    )}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <Status label={inv.status} color={statusColor(inv.status, colors)} />
                    {inv.status === "PENDING" && confirmRevokeId !== inv.id && (
                      <Pressable onPress={() => setConfirmRevokeId(inv.id)}>
                        <Text style={{ color: colors.redText, fontSize: 11, fontWeight: "700" }}>Revoke</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          )}

          <Card>
            <Text style={shared.formEyebrow}>ADD OR UPDATE SERVICE CATEGORY ({categories.length} ACTIVE)</Text>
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

        {/* Right Column: User Directory */}
        <View style={isDesktop ? { flex: 6, gap: 16 } : local.stack}>
          <Card>
            <Text style={shared.formEyebrow}>USER DIRECTORY & ROLE MANAGEMENT ({users.length})</Text>
            <View style={{ marginBottom: 12 }}>
              <SearchInput value={userSearch} onChangeText={setUserSearch} placeholder="Filter users by name, email, or role..." />
            </View>
            {filteredUsers.map((u, idx) => (
              <View key={u.id} style={[local.adminRow, idx === 0 && { borderTopWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <View style={local.rowBetween}>
                    <Text style={local.itemTitle}>{u.name} {u.id === user.id ? "(You)" : ""}</Text>
                    <Status label={u.active ? "ACTIVE" : "INACTIVE"} color={u.active ? colors.green : colors.red} />
                  </View>
                  <Text style={local.sub}>{u.email} · {u.role.toUpperCase()}</Text>
                  {u.id !== user.id && u.role !== "customer" && (
                    <View style={[shared.chipWrap, { marginTop: 8 }]}>
                      {(["technician", "senior", "manager"] as const).map((r) => (
                        <Chip key={r} label={r.toUpperCase()} active={u.role === r} onPress={() => changeUserRole(u, r)} />
                      ))}
                      <Chip
                        label={u.active ? "Deactivate" : "Activate"}
                        onPress={() => {
                          if (u.active) {
                            setConfirmDeactivate(u);
                          } else {
                            toggleUserActive(u);
                          }
                        }}
                      />
                    </View>
                  )}
                  {confirmDeactivate?.id === u.id && (
                    <View style={{ marginTop: 8 }}>
                      <InlineConfirm
                        message={`Deactivate ${u.name}? Active sessions will no longer authenticate.`}
                        confirmLabel="Deactivate User"
                        busy={busy}
                        onConfirm={() => toggleUserActive(u)}
                        onCancel={() => setConfirmDeactivate(null)}
                      />
                    </View>
                  )}
                </View>
              </View>
            ))}
          </Card>
        </View>
      </View>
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
  const { colors } = useTheme();
  const local = useThemedStyles(createLocalStyles);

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
    <View style={local.page}>
      <BackTitle title="Notifications" copy="Case updates, assignments, and review alerts." onBack={onBack} />
      {error ? <ErrorBanner message={error} /> : null}
      {items.some((i) => !i.read) && (
        <View style={{ alignSelf: "flex-start" }}>
          <Button label="Mark All Read" icon="check-all" secondary small onPress={markAll} />
        </View>
      )}
      {busy && items.length === 0 ? (
        <Loading label="Loading notifications..." />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon="bell-outline" title="No notifications" copy="You're all caught up." />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((n) => (
            <Pressable key={n.id} onPress={() => markRead(n)}>
              {({ hovered }: any) => (
                <Card accent={!n.read} style={hovered ? local.cardHover : undefined}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{n.title}</Text>
                      <Text style={local.body}>{n.message}</Text>
                    </View>
                    {!n.read && <Status label="NEW" color={colors.orange} />}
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
    title: { color: colors.text, fontSize: 19, fontWeight: "900" as const, letterSpacing: -0.4 },
    kpiRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 12 },
    rowBetween: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "flex-start" as const, gap: 10 },
    cardHover: { borderColor: colors.orangeBorder },
    searchRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
    itemTitle: { color: colors.text, fontSize: 14, fontWeight: "800" as const },
    sub: { color: colors.muted, fontSize: 12, marginTop: 3 },
    body: { color: colors.soft, fontSize: 13, lineHeight: 19, marginTop: 5 },
    metaLine: { color: colors.soft, fontSize: 12, marginTop: 4, lineHeight: 18 },
    kbSection: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
    innerCard: {
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 4,
    },
    reviewActions: { flexDirection: "row" as const, gap: 8, flexWrap: "wrap" as const, marginTop: 12 },
    adminRow: {
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      flexDirection: "row" as const,
      alignItems: "flex-start" as const,
      gap: 10,
      ...webPointer,
    },
  };
}
