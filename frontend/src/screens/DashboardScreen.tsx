import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import type { EquipmentItem, ServiceCaseItem, User } from "@/src/types";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  KPIStatCard,
  LifecyclePipeline,
  Loading,
  ProgressBar,
  SectionTitle,
  Status,
  statusColor,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

export function DashboardScreen({
  user,
  data,
  busy,
  onRefresh,
  onOpenCase,
  onOpenCases,
  onOpenEquipment,
  onCreateRequest,
  onStartDiagnosis,
  onOpenAssistant,
  onOpenReviews,
  onOpenAdmin,
}: {
  user: User;
  data: any;
  busy: boolean;
  onRefresh: () => void;
  onOpenCase: (caseId: string) => void;
  onOpenCases: () => void;
  onOpenEquipment: () => void;
  onCreateRequest: () => void;
  onStartDiagnosis: () => void;
  onOpenAssistant: () => void;
  onOpenReviews: () => void;
  onOpenAdmin: () => void;
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 960;
  const isTablet = width >= 640;

  if (busy && !data) return <Loading label="Loading live operations dashboard..." />;

  const firstName = user.name.split(" ")[0];
  const metrics = data?.metrics || {};
  const activeJobs: ServiceCaseItem[] = data?.active_jobs || [];
  const recentCases: ServiceCaseItem[] = data?.recent_cases || [];

  const headerCopy =
    user.role === "customer"
      ? {
          eyebrow: `EQUIPMENT OWNER · ${firstName.toUpperCase()}`,
          title: `Welcome back, ${firstName}`,
          sub:
            (metrics.active_requests ?? 0) > 0
              ? `${metrics.active_requests} active service request(s) currently in progress across ${metrics.equipment_count ?? 0} registered assets.`
              : `Tracking ${metrics.equipment_count ?? 0} registered asset(s). Use AI triage or request maintenance anytime.`,
        }
      : user.role === "technician"
        ? {
            eyebrow: `FIELD OPERATIONS · ${firstName.toUpperCase()}`,
            title: `Field Dispatch, ${firstName}`,
            sub:
              (metrics.assigned_count ?? 0) > 0
                ? `${metrics.assigned_count} assigned job(s) ready for inspection, guided diagnosis, and resolution.`
                : "No active jobs assigned. Launch Guided Diagnosis or AI Support for field triage.",
          }
        : user.role === "senior"
          ? {
              eyebrow: `TECHNICAL GOVERNANCE · ${firstName.toUpperCase()}`,
              title: `Verification Desk, ${firstName}`,
              sub:
                (metrics.pending_reviews ?? 0) > 0
                  ? `${metrics.pending_reviews} item(s) awaiting senior technical verification and knowledge sign-off.`
                  : "Verification queue clear. Monitor active field cases and verified solutions.",
            }
          : {
              eyebrow: `OPERATIONS COMMAND · ${firstName.toUpperCase()}`,
              title: `Operations Command`,
              sub:
                (metrics.open_cases ?? 0) > 0
                  ? `${metrics.open_cases} unassigned request(s) awaiting dispatch across ${metrics.active_technicians ?? 0} active technicians.`
                  : `All requests dispatched across ${metrics.active_technicians ?? 0} active technicians (${metrics.successful_rate ?? 0}% resolution rate).`,
            };

  return (
    <View style={local.page}>
      {/* Compact Workspace Header Bar */}
      <View style={[local.heroToolbar, !isTablet && local.heroToolbarMobile]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={local.heroEyebrow}>{headerCopy.eyebrow}</Text>
          <Text style={local.heroTitle}>{headerCopy.title}</Text>
          <Text style={local.heroSub}>{headerCopy.sub}</Text>
        </View>

        <View style={local.toolbarActions}>
          <Pressable
            onPress={onRefresh}
            style={({ pressed, hovered }: any) => [
              local.refreshBtn,
              hovered && local.refreshBtnHover,
              pressed && shared.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Refresh dashboard"
          >
            <Icon name="refresh" size={18} color={colors.soft} />
          </Pressable>

          {user.role === "customer" && (
            <>
              <Button label="AI Help" icon="robot-outline" secondary small onPress={onOpenAssistant} />
              <Button label="Request Service" icon="plus-circle-outline" small onPress={onCreateRequest} />
            </>
          )}

          {user.role === "technician" && (
            <>
              <Button label="AI Support" icon="robot-outline" secondary small onPress={onOpenAssistant} />
              <Button label="Start Diagnosis" icon="stethoscope" small onPress={onStartDiagnosis} />
            </>
          )}

          {user.role === "senior" && (
            <>
              <Button label="AI Support" icon="robot-outline" secondary small onPress={onOpenAssistant} />
              <Button
                label={`Review Queue (${metrics.pending_reviews || 0})`}
                icon="shield-check-outline"
                small
                onPress={onOpenReviews}
              />
            </>
          )}

          {user.role === "manager" && (
            <>
              <Button label="Staff & Admin" icon="account-cog-outline" secondary small onPress={onOpenAdmin} />
              <Button label="Manage Cases" icon="clipboard-check-outline" small onPress={onOpenCases} />
            </>
          )}
        </View>
      </View>

      {/* Role KPI Grid */}
      {user.role === "manager" && (
        <View style={local.kpiGrid}>
          <KPIStatCard
            label="Total Service Cases"
            value={metrics.total_cases ?? 0}
            subtitle={`${metrics.resolved_cases ?? 0} resolved or closed`}
            icon="clipboard-text-outline"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Unassigned Queue"
            value={metrics.open_cases ?? 0}
            subtitle="Awaiting technician dispatch"
            icon="inbox-arrow-down"
            tone={(metrics.open_cases ?? 0) > 0 ? "red" : "green"}
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Active Field Work"
            value={metrics.in_progress_cases ?? 0}
            subtitle={`${metrics.pending_case_reviews ?? 0} pending senior review`}
            icon="wrench-clock"
            tone="orange"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Resolution Rate"
            value={`${metrics.successful_rate ?? 0}%`}
            subtitle={`${metrics.active_technicians ?? 0} active technicians`}
            icon="check-decagram-outline"
            tone="green"
            onPress={onOpenAdmin}
          />
        </View>
      )}

      {user.role === "customer" && (
        <View style={local.kpiGrid}>
          <KPIStatCard
            label="Registered Equipment"
            value={metrics.equipment_count ?? 0}
            subtitle="Tracked assets in vault"
            icon="devices"
            tone="blue"
            onPress={onOpenEquipment}
          />
          <KPIStatCard
            label="Active Requests"
            value={metrics.active_requests ?? 0}
            subtitle="In progress or queued"
            icon="progress-wrench"
            tone="orange"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Resolved Cases"
            value={metrics.resolved_cases ?? 0}
            subtitle={`Of ${metrics.total_cases ?? 0} total logged`}
            icon="check-circle-outline"
            tone="green"
            onPress={onOpenCases}
          />
        </View>
      )}

      {user.role === "technician" && (
        <View style={local.kpiGrid}>
          <KPIStatCard
            label="Assigned Active"
            value={metrics.assigned_count ?? 0}
            subtitle={`${metrics.in_progress_count ?? 0} currently in progress`}
            icon="clipboard-account-outline"
            tone="orange"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Waiting / Review"
            value={(metrics.waiting_parts_count ?? 0) + (metrics.pending_review_count ?? 0)}
            subtitle={`${metrics.waiting_parts_count ?? 0} parts · ${metrics.pending_review_count ?? 0} review`}
            icon="clock-outline"
            tone="yellow"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Resolved Cases"
            value={metrics.resolved_cases ?? 0}
            subtitle={`Of ${metrics.total_cases ?? 0} assigned`}
            icon="check-decagram-outline"
            tone="green"
          />
          <KPIStatCard
            label="KB Contributions"
            value={metrics.contributions ?? 0}
            subtitle="Field solution signals"
            icon="lightbulb-on-outline"
            tone="blue"
          />
        </View>
      )}

      {user.role === "senior" && (
        <View style={local.kpiGrid}>
          <KPIStatCard
            label="Cases to Review"
            value={metrics.pending_case_reviews ?? 0}
            subtitle="Technician resolutions awaiting sign-off"
            icon="shield-check-outline"
            tone={(metrics.pending_case_reviews ?? 0) > 0 ? "yellow" : "green"}
            onPress={onOpenReviews}
          />
          <KPIStatCard
            label="Solution & Article Queue"
            value={(metrics.pending_solution_reviews ?? 0) + (metrics.pending_article_reviews ?? 0)}
            subtitle={`${metrics.pending_solution_reviews ?? 0} signals · ${metrics.pending_article_reviews ?? 0} articles`}
            icon="book-check-outline"
            tone="orange"
            onPress={onOpenReviews}
          />
          <KPIStatCard
            label="Active Field Cases"
            value={metrics.unresolved_count ?? 0}
            subtitle="Open, assigned, or in progress"
            icon="wrench-outline"
            tone="blue"
            onPress={onOpenCases}
          />
          <KPIStatCard
            label="Verified Knowledge"
            value={(metrics.verified_solutions ?? 0) + (metrics.published_articles ?? 0)}
            subtitle={`${metrics.published_articles ?? 0} published guides`}
            icon="check-all"
            tone="green"
          />
        </View>
      )}

      {/* ==================== MANAGER LAYOUT ==================== */}
      {user.role === "manager" && (
        <View style={isDesktop ? local.splitGrid : local.stack}>
          {/* Left Primary Column */}
          <View style={isDesktop ? local.colPrimary : local.stack}>
            {/* Dispatch Queue */}
            <Card>
              <SectionTitle
                eyebrow="DISPATCH QUEUE"
                title={`Unassigned Service Requests (${(data?.pending_assignments || []).length})`}
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>All cases →</Text>
                  </Pressable>
                }
              />

              {(data?.pending_assignments || []).length === 0 ? (
                <EmptyState
                  icon="check-all"
                  title="Dispatch queue is clear"
                  copy="Every open service request currently has a technician assigned."
                />
              ) : (
                <View style={local.tableWrap}>
                  {isTablet && (
                    <View style={local.tableHeader}>
                      <Text style={[local.th, { flex: 1.1 }]}>CASE</Text>
                      <Text style={[local.th, { flex: 1.8 }]}>EQUIPMENT & CUSTOMER</Text>
                      <Text style={[local.th, { flex: 0.9 }]}>PRIORITY</Text>
                      <Text style={[local.th, { width: 84, textAlign: "right" }]}>ACTION</Text>
                    </View>
                  )}
                  {(data.pending_assignments as ServiceCaseItem[]).map((c, idx) => (
                    <Pressable
                      key={c.id}
                      onPress={() => onOpenCase(c.id)}
                      style={({ hovered }: any) => [
                        local.tableRow,
                        idx === 0 && !isTablet && { borderTopWidth: 0 },
                        hovered && local.tableRowHover,
                      ]}
                    >
                      {isTablet ? (
                        <>
                          <View style={{ flex: 1.1, minWidth: 0 }}>
                            <Text style={local.caseNum}>{c.case_number}</Text>
                            <Text style={local.cellSub} numberOfLines={1}>{c.category_name}</Text>
                          </View>
                          <View style={{ flex: 1.8, minWidth: 0 }}>
                            <Text style={local.cellTitle} numberOfLines={1}>
                              {c.brand} {c.equipment_type}
                            </Text>
                            <Text style={local.cellSub} numberOfLines={1}>
                              {c.customer_name || "Customer"} · {c.problem_description}
                            </Text>
                          </View>
                          <View style={{ flex: 0.9, alignItems: "flex-start" }}>
                            <Status label={c.priority} color={statusColor(c.priority, colors)} />
                          </View>
                          <View style={{ width: 84, alignItems: "flex-end" }}>
                            <View style={local.inlineActionPill}>
                              <Text style={local.inlineActionText}>Assign</Text>
                              <Icon name="arrow-right" size={13} color={colors.orange} />
                            </View>
                          </View>
                        </>
                      ) : (
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={local.rowBetween}>
                            <Text style={local.caseNum}>{c.case_number} · {c.equipment_type}</Text>
                            <Status label={c.priority} color={statusColor(c.priority, colors)} />
                          </View>
                          <Text style={local.cellSub}>{c.customer_name || "Customer"} · {c.category_name}</Text>
                          <Text style={local.cellBody} numberOfLines={2}>{c.problem_description}</Text>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>

            {/* Active Field Operations */}
            <Card>
              <SectionTitle
                eyebrow="LIVE OPERATIONS"
                title="Active Service Cases"
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>Open console →</Text>
                  </Pressable>
                }
              />
              {activeJobs.length === 0 ? (
                <EmptyState
                  icon="clipboard-outline"
                  title="No active cases"
                  copy="Active service cases across all technicians will appear here."
                />
              ) : (
                <View style={local.tableWrap}>
                  {isTablet && (
                    <View style={local.tableHeader}>
                      <Text style={[local.th, { flex: 1.1 }]}>CASE</Text>
                      <Text style={[local.th, { flex: 1.5 }]}>ASSET</Text>
                      <Text style={[local.th, { flex: 1.1 }]}>ASSIGNEE</Text>
                      <Text style={[local.th, { flex: 1 }]}>STATUS</Text>
                    </View>
                  )}
                  {activeJobs.map((c, idx) => (
                    <Pressable
                      key={c.id}
                      onPress={() => onOpenCase(c.id)}
                      style={({ hovered }: any) => [
                        local.tableRow,
                        idx === 0 && !isTablet && { borderTopWidth: 0 },
                        hovered && local.tableRowHover,
                      ]}
                    >
                      {isTablet ? (
                        <>
                          <View style={{ flex: 1.1, minWidth: 0 }}>
                            <Text style={local.caseNum}>{c.case_number}</Text>
                            <Text style={local.cellSub} numberOfLines={1}>{c.priority} priority</Text>
                          </View>
                          <View style={{ flex: 1.5, minWidth: 0 }}>
                            <Text style={local.cellTitle} numberOfLines={1}>
                              {c.brand} {c.equipment_type}
                            </Text>
                            <Text style={local.cellSub} numberOfLines={1}>{c.category_name}</Text>
                          </View>
                          <View style={{ flex: 1.1, minWidth: 0 }}>
                            <Text style={local.cellTitle} numberOfLines={1}>
                              {c.technician_name || "Unassigned"}
                            </Text>
                          </View>
                          <View style={{ flex: 1, alignItems: "flex-start" }}>
                            <Status label={c.status} color={statusColor(c.status, colors)} />
                          </View>
                        </>
                      ) : (
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={local.rowBetween}>
                            <Text style={local.caseNum}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                            <Status label={c.status} color={statusColor(c.status, colors)} />
                          </View>
                          <Text style={local.cellSub}>
                            {c.category_name} · {c.technician_name || "Unassigned"}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>
          </View>

          {/* Right Insights Rail */}
          <View style={isDesktop ? local.colSecondary : local.stack}>
            {/* Technician Workload */}
            <Card>
              <SectionTitle
                eyebrow="CAPACITY"
                title="Technician Workload"
                action={
                  <Pressable onPress={onOpenAdmin}>
                    <Text style={local.link}>Staff →</Text>
                  </Pressable>
                }
              />
              {(data?.technician_workload || []).length === 0 ? (
                <EmptyState
                  icon="account-hard-hat"
                  title="No active technicians"
                  copy="Invite technicians or senior engineers in Admin."
                />
              ) : (
                <View style={{ gap: 14 }}>
                  {(() => {
                    const list = data.technician_workload as any[];
                    const maxLoad = Math.max(
                      1,
                      ...list.map((t) => (t.active_cases || 0) + (t.resolved_cases || 0))
                    );
                    return list.map((t) => (
                      <View key={t.technician_id} style={local.workloadItem}>
                        <View style={local.rowBetween}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                            <Text style={local.cellTitle} numberOfLines={1}>{t.name}</Text>
                            <View style={local.miniRolePill}>
                              <Text style={local.miniRoleText}>{t.role.toUpperCase()}</Text>
                            </View>
                          </View>
                          <Text style={local.cellSub}>
                            {t.active_cases} active · {t.resolved_cases} done
                          </Text>
                        </View>
                        <View style={local.workloadTrack}>
                          <View
                            style={[
                              local.workloadFill,
                              {
                                width: `${Math.min(100, Math.round(((t.active_cases || 0) / maxLoad) * 100))}%`,
                                backgroundColor:
                                  t.active_cases >= 4 ? colors.red : t.active_cases > 0 ? colors.orange : colors.green,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    ));
                  })()}
                </View>
              )}
            </Card>

            {/* Category Distribution */}
            <Card>
              <SectionTitle eyebrow="DEMAND" title="Category Distribution" />
              {(data?.category_distribution || []).length === 0 ? (
                <EmptyState
                  icon="shape-outline"
                  title="No category data yet"
                  copy="Distribution populates automatically as service cases are logged."
                />
              ) : (
                <View style={{ gap: 12 }}>
                  {(() => {
                    const cats = data.category_distribution as any[];
                    const maxCount = Math.max(1, ...cats.map((c) => c.count || 0));
                    return cats.map((cat) => (
                      <ProgressBar
                        key={cat.category_id}
                        label={cat.name}
                        value={cat.count}
                        max={maxCount}
                        color={colors.blue}
                        rightText={`${cat.count} cases`}
                      />
                    ));
                  })()}
                </View>
              )}
            </Card>

            {/* Recent Activity */}
            <Card>
              <SectionTitle eyebrow="ACTIVITY" title="Recent Case Updates" />
              <RecentCasesList cases={recentCases} onOpenCase={onOpenCase} />
            </Card>
          </View>
        </View>
      )}

      {/* ==================== CUSTOMER LAYOUT ==================== */}
      {user.role === "customer" && (
        <View style={isDesktop ? local.splitGrid : local.stack}>
          <View style={isDesktop ? local.colPrimary : local.stack}>
            {/* Active Service Requests with Status Tracking */}
            <Card>
              <SectionTitle
                eyebrow="LIVE TRACKING"
                title={`Active Service Requests (${activeJobs.length})`}
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>All requests →</Text>
                  </Pressable>
                }
              />
              {activeJobs.length === 0 ? (
                <EmptyState
                  icon="clipboard-text-outline"
                  title="No active requests"
                  copy="Submit a service request for any registered equipment whenever maintenance is needed."
                  action={<Button label="Request Service" icon="plus" small onPress={onCreateRequest} />}
                />
              ) : (
                <View style={{ gap: 12 }}>
                  {activeJobs.map((c) => {
                    return (
                      <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                        {({ hovered }: any) => (
                          <View style={[local.innerCard, hovered && local.innerCardHover]}>
                            <View style={local.rowBetween}>
                              <View style={{ flex: 1 }}>
                                <Text style={local.caseNum}>
                                  {c.case_number} · {c.brand} {c.equipment_type}
                                </Text>
                                <Text style={local.cellSub}>
                                  {c.category_name} {c.technician_name ? `· Tech: ${c.technician_name}` : "· Awaiting assignment"}
                                </Text>
                              </View>
                              <Status label={c.status} color={statusColor(c.status, colors)} />
                            </View>
                            <Text style={local.cellBody} numberOfLines={2}>{c.problem_description}</Text>

                            <LifecyclePipeline status={c.status} />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* Service History */}
            <Card>
              <SectionTitle
                eyebrow="SERVICE HISTORY"
                title="Recent & Resolved Cases"
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>View all →</Text>
                  </Pressable>
                }
              />
              <RecentCasesList cases={recentCases} onOpenCase={onOpenCase} />
            </Card>
          </View>

          <View style={isDesktop ? local.colSecondary : local.stack}>
            {/* Registered Equipment Overview */}
            <Card>
              <SectionTitle
                eyebrow="EQUIPMENT VAULT"
                title={`Registered Assets (${(data?.equipment || []).length})`}
                action={
                  <Pressable onPress={onOpenEquipment}>
                    <Text style={local.link}>Manage →</Text>
                  </Pressable>
                }
              />
              {(data?.equipment || []).length === 0 ? (
                <EmptyState
                  icon="devices"
                  title="No equipment registered"
                  copy="Add your HVAC, appliance, electrical, industrial, or IT unit to request maintenance."
                  action={<Button label="Register Equipment" icon="plus" small onPress={onOpenEquipment} />}
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {(data.equipment as EquipmentItem[]).slice(0, 4).map((eq) => (
                    <Pressable key={eq.id} onPress={onOpenEquipment}>
                      {({ hovered }: any) => (
                        <View style={[local.innerCard, hovered && local.innerCardHover]}>
                          <View style={local.rowBetween}>
                            <View style={{ flex: 1 }}>
                              <Text style={local.cellTitle}>{eq.brand} {eq.equipment_type}</Text>
                              <Text style={local.cellSub}>
                                {eq.category_name} {eq.model ? `· ${eq.model}` : ""} {eq.location ? `· ${eq.location}` : ""}
                              </Text>
                            </View>
                            <Status label={`${eq.service_count ?? 0} cases`} color={colors.blue} />
                          </View>
                        </View>
                      )}
                    </Pressable>
                  ))}
                  <Button
                    label="Register New Equipment"
                    icon="plus"
                    secondary
                    small
                    onPress={onOpenEquipment}
                  />
                </View>
              )}
            </Card>

            {/* AI Help Entry Point */}
            <Card accent>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <View style={local.aiBadgeIcon}>
                  <Icon name="robot-outline" size={20} color={colors.orange} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={shared.eyebrow}>INTELLIGENT TRIAGE</Text>
                  <Text style={local.cellTitle}>ServiceVault AI Assistant</Text>
                </View>
              </View>
              <Text style={local.cellBody}>
                Get safe preliminary checks, safety advisories, and maintenance guidance grounded in your equipment before scheduling a technician.
              </Text>
              <View style={{ marginTop: 12 }}>
                <Button label="Open AI Troubleshooting" icon="arrow-right" small onPress={onOpenAssistant} />
              </View>
            </Card>
          </View>
        </View>
      )}

      {/* ==================== TECHNICIAN LAYOUT ==================== */}
      {user.role === "technician" && (
        <View style={isDesktop ? local.splitGrid : local.stack}>
          <View style={isDesktop ? local.colPrimary : local.stack}>
            <Card>
              <SectionTitle
                eyebrow="FIELD QUEUE"
                title={`Assigned Jobs (${activeJobs.length})`}
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>All cases →</Text>
                  </Pressable>
                }
              />
              {activeJobs.length === 0 ? (
                <EmptyState
                  icon="clipboard-check-outline"
                  title="No active jobs assigned"
                  copy="Assigned service cases will appear here when dispatched by your manager."
                  action={<Button label="Run Standalone Diagnosis" icon="stethoscope" small onPress={onStartDiagnosis} />}
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {activeJobs.map((c) => (
                    <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                      {({ hovered }: any) => (
                        <View style={[local.innerCard, hovered && local.innerCardHover]}>
                          <View style={local.rowBetween}>
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <Text style={local.caseNum}>{c.case_number}</Text>
                                <Status label={c.priority} color={statusColor(c.priority, colors)} />
                              </View>
                              <Text style={[local.cellTitle, { marginTop: 4 }]}>
                                {c.brand} {c.equipment_type} {c.model ? `(${c.model})` : ""}
                              </Text>
                              <Text style={local.cellSub}>
                                {c.category_name} · Customer: {c.customer_name || "Field Direct"}
                              </Text>
                            </View>
                            <Status label={c.status} color={statusColor(c.status, colors)} />
                          </View>
                          <Text style={local.cellBody} numberOfLines={2}>{c.problem_description}</Text>
                          <View style={local.cardFooterHint}>
                            <Text style={local.link}>Open case workspace & submit resolution →</Text>
                          </View>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>
          </View>

          <View style={isDesktop ? local.colSecondary : local.stack}>
            <Card accent>
              <Text style={shared.formEyebrow}>FIELD DIAGNOSTIC WORKSPACE</Text>
              <Text style={local.cellTitle}>Guided Troubleshooting & AI Support</Text>
              <Text style={[local.cellBody, { marginBottom: 14 }]}>
                Extract structured symptoms, review ranked root-cause paths, execute diagnostic checks, and document verified repairs.
              </Text>
              <View style={{ gap: 8 }}>
                <Button label="Launch Guided Diagnosis" icon="stethoscope" onPress={onStartDiagnosis} />
                <Button label="Ask AI Field Support" icon="robot-outline" secondary onPress={onOpenAssistant} />
              </View>
            </Card>

            <Card>
              <SectionTitle eyebrow="RECENT FIELD LOG" title="Recent Assigned Cases" />
              <RecentCasesList cases={recentCases} onOpenCase={onOpenCase} />
            </Card>
          </View>
        </View>
      )}

      {/* ==================== SENIOR TECHNICIAN LAYOUT ==================== */}
      {user.role === "senior" && (
        <View style={isDesktop ? local.splitGrid : local.stack}>
          <View style={isDesktop ? local.colPrimary : local.stack}>
            <Card>
              <SectionTitle
                eyebrow="VERIFICATION QUEUE"
                title={`Resolutions Awaiting Senior Review (${(data?.pending_review_cases || []).length})`}
                action={
                  <Pressable onPress={onOpenReviews}>
                    <Text style={local.link}>Full review queue →</Text>
                  </Pressable>
                }
              />
              {(data?.pending_review_cases || []).length === 0 ? (
                <EmptyState
                  icon="shield-check"
                  title="Review queue is clear"
                  copy="Technician resolutions submitted for sign-off will appear here."
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {(data.pending_review_cases as ServiceCaseItem[]).map((c) => (
                    <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                      {({ hovered }: any) => (
                        <View style={[local.innerCard, hovered && local.innerCardHover]}>
                          <View style={local.rowBetween}>
                            <View style={{ flex: 1 }}>
                              <Text style={local.caseNum}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                              <Text style={local.cellSub}>
                                Submitted by {c.technician_name || c.technician || "Technician"} · {c.category_name}
                              </Text>
                            </View>
                            <Status label="PENDING REVIEW" color={colors.yellow} />
                          </View>
                          <Text style={[local.cellTitle, { marginTop: 6 }]} numberOfLines={1}>
                            Diagnosis: {c.actual_diagnosis || "Pending detail"}
                          </Text>
                          {c.repair_performed ? (
                            <Text style={local.cellBody} numberOfLines={2}>{c.repair_performed}</Text>
                          ) : null}
                          <View style={local.cardFooterHint}>
                            <Text style={local.link}>Review findings, approve or request changes →</Text>
                          </View>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>

            <Card>
              <SectionTitle
                eyebrow="FIELD VISIBILITY"
                title="Active Unresolved Cases"
                action={
                  <Pressable onPress={onOpenCases}>
                    <Text style={local.link}>All cases →</Text>
                  </Pressable>
                }
              />
              <RecentCasesList cases={activeJobs} onOpenCase={onOpenCase} emptyTitle="No active field cases" />
            </Card>
          </View>

          <View style={isDesktop ? local.colSecondary : local.stack}>
            <Card accent>
              <Text style={shared.formEyebrow}>KNOWLEDGE & QUALITY SIGNALS</Text>
              <View style={{ gap: 10, marginBottom: 14 }}>
                <View style={local.summaryLine}>
                  <Text style={local.cellSub}>Pending case resolutions</Text>
                  <Text style={local.caseNum}>{metrics.pending_case_reviews ?? 0}</Text>
                </View>
                <View style={local.summaryLine}>
                  <Text style={local.cellSub}>Pending solution signals</Text>
                  <Text style={local.caseNum}>{metrics.pending_solution_reviews ?? 0}</Text>
                </View>
                <View style={local.summaryLine}>
                  <Text style={local.cellSub}>Pending KB articles</Text>
                  <Text style={local.caseNum}>{metrics.pending_article_reviews ?? 0}</Text>
                </View>
                <View style={local.summaryLine}>
                  <Text style={local.cellSub}>Published KB articles</Text>
                  <Text style={[local.caseNum, { color: colors.green }]}>{metrics.published_articles ?? 0}</Text>
                </View>
              </View>
              <Button label="Open Verification Workspace" icon="shield-check-outline" onPress={onOpenReviews} />
            </Card>

            <Card>
              <SectionTitle eyebrow="RECENT ACTIVITY" title="Recent Case Log" />
              <RecentCasesList cases={recentCases} onOpenCase={onOpenCase} />
            </Card>
          </View>
        </View>
      )}
    </View>
  );
}

function RecentCasesList({
  cases,
  onOpenCase,
  emptyTitle = "No case history yet",
}: {
  cases: ServiceCaseItem[];
  onOpenCase: (id: string) => void;
  emptyTitle?: string;
}) {
  const { colors } = useTheme();
  const local = useThemedStyles(createLocalStyles);

  if (cases.length === 0) {
    return (
      <EmptyState
        icon="history"
        title={emptyTitle}
        copy="Completed and recent service cases will appear here."
      />
    );
  }

  return (
    <View>
      {cases.slice(0, 6).map((c, idx) => (
        <Pressable
          key={c.id}
          onPress={() => onOpenCase(c.id)}
          style={({ hovered }: any) => [
            local.recentRow,
            idx > 0 && local.recentBorder,
            hovered && local.tableRowHover,
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={local.cellTitle} numberOfLines={1}>
              {c.case_number} · {c.actual_diagnosis || c.equipment_type}
            </Text>
            <Text style={local.cellSub} numberOfLines={1}>
              {c.brand} {c.model} {c.technician_name ? `· ${c.technician_name}` : ""}
            </Text>
          </View>
          <Status label={c.status} color={statusColor(c.status, colors)} />
        </Pressable>
      ))}
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  const webPointer = Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {};
  return {
    page: { gap: 20 },
    stack: { gap: 16 },
    heroToolbar: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      gap: 16,
      backgroundColor: colors.panel,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
    },
    heroToolbarMobile: {
      flexDirection: "column" as const,
      alignItems: "stretch" as const,
    },
    heroEyebrow: {
      color: colors.orange,
      fontSize: 11,
      fontWeight: "800" as const,
      letterSpacing: 1.2,
    },
    heroTitle: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "900" as const,
      letterSpacing: -0.5,
      marginTop: 3,
    },
    heroSub: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 3,
    },
    toolbarActions: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      flexWrap: "wrap" as const,
      gap: 8,
    },
    refreshBtn: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      ...webPointer,
    },
    refreshBtnHover: {
      borderColor: colors.orangeBorder,
      backgroundColor: colors.surfaceHover,
    },
    kpiGrid: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 12,
    },
    splitGrid: {
      flexDirection: "row" as const,
      alignItems: "flex-start" as const,
      gap: 18,
    },
    colPrimary: {
      flex: 7,
      minWidth: 0,
      gap: 16,
    },
    colSecondary: {
      flex: 5,
      minWidth: 0,
      gap: 16,
    },
    link: {
      color: colors.orange,
      fontSize: 12,
      fontWeight: "800" as const,
    },
    tableWrap: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      overflow: "hidden" as const,
    },
    tableHeader: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: colors.tableHeaderBg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 10,
    },
    th: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "800" as const,
      letterSpacing: 0.8,
    },
    tableRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      gap: 10,
      ...webPointer,
    },
    tableRowHover: {
      backgroundColor: colors.surfaceHover,
    },
    caseNum: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800" as const,
      fontVariant: ["tabular-nums"] as any,
    },
    cellTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700" as const,
    },
    cellSub: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 2,
    },
    cellBody: {
      color: colors.soft,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 5,
    },
    inlineActionPill: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
    },
    inlineActionText: {
      color: colors.orangeText,
      fontSize: 11,
      fontWeight: "800" as const,
    },
    rowBetween: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      gap: 10,
    },
    workloadItem: {
      gap: 7,
      paddingBottom: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    workloadTrack: {
      height: 7,
      borderRadius: 999,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      overflow: "hidden" as const,
    },
    workloadFill: {
      height: "100%" as const,
      borderRadius: 999,
    },
    miniRolePill: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    miniRoleText: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "800" as const,
    },
    innerCard: {
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.panel2,
      borderWidth: 1,
      borderColor: colors.border,
      ...webPointer,
    },
    innerCardHover: {
      borderColor: colors.orangeBorder,
      backgroundColor: colors.surfaceHover,
    },
    stageRow: {
      flexDirection: "row" as const,
      gap: 6,
      marginTop: 12,
    },
    stageStep: {
      flex: 1,
      gap: 4,
    },
    stageBar: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
    },
    stageLabel: {
      color: colors.subtle,
      fontSize: 9,
      fontWeight: "800" as const,
      letterSpacing: 0.3,
    },
    aiBadgeIcon: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    cardFooterHint: {
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    summaryLine: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    recentRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 8,
      gap: 10,
      ...webPointer,
    },
    recentBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
  };
}
