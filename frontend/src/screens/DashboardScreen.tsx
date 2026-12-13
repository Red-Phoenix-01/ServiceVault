import { Pressable, StyleSheet, Text, View } from "react-native";
import type { EquipmentItem, ServiceCaseItem, User } from "@/src/types";
import { Button, C, Card, EmptyState, Icon, Loading, Metric, SectionTitle, Status, statusColor, styles } from "@/src/components";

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
  if (busy && !data) return <Loading label="Loading live dashboard..." />;

  const firstName = user.name.split(" ")[0].toUpperCase();
  const metrics = data?.metrics || {};
  const activeJobs: ServiceCaseItem[] = data?.active_jobs || [];
  const recentCases: ServiceCaseItem[] = data?.recent_cases || [];

  return (
    <View style={styles.rowGap}>
      <View style={local.greetingRow}>
        <View style={{ flex: 1 }}>
          <Text style={local.greetingSmall}>WELCOME BACK, {firstName}</Text>
          <Text style={local.greetingTitle}>
            {user.role === "customer"
              ? "Your equipment & service hub"
              : user.role === "technician"
                ? "Field operations queue"
                : user.role === "senior"
                  ? "Senior verification & triage"
                  : "Service operations overview"}
          </Text>
          <Text style={local.greetingCopy}>
            {user.role === "customer"
              ? "Track equipment, ask AI triage, and monitor technician updates."
              : user.role === "technician"
                ? "Manage assigned jobs, record findings, and submit resolutions."
                : user.role === "senior"
                  ? "Verify resolutions, mentor field work, and approve knowledge."
                  : "Monitor case flow, assign technicians, and track category demand."}
          </Text>
        </View>
        <Pressable onPress={onRefresh} style={local.refreshBtn} accessibilityLabel="Refresh dashboard">
          <Icon name="refresh" size={18} color={C.soft} />
        </Pressable>
      </View>

      {/* Primary Role Actions */}
      {user.role === "customer" && (
        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button label="Request Service" icon="plus-circle-outline" onPress={onCreateRequest} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="AI Assistant" icon="robot-outline" secondary onPress={onOpenAssistant} />
          </View>
        </View>
      )}

      {user.role === "technician" && (
        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button label="Start Diagnosis" icon="stethoscope" onPress={onStartDiagnosis} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="AI Support" icon="robot-outline" secondary onPress={onOpenAssistant} />
          </View>
        </View>
      )}

      {user.role === "senior" && (
        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button
              label={`Review Queue (${metrics.pending_reviews || 0})`}
              icon="shield-check-outline"
              onPress={onOpenReviews}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="AI Support" icon="robot-outline" secondary onPress={onOpenAssistant} />
          </View>
        </View>
      )}

      {user.role === "manager" && (
        <View style={local.actionRow}>
          <View style={{ flex: 1 }}>
            <Button label="Assign & Manage Cases" icon="clipboard-check-outline" onPress={onOpenCases} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Staff & Categories" icon="account-cog-outline" secondary onPress={onOpenAdmin} />
          </View>
        </View>
      )}

      {/* Role Metrics Card */}
      <Card>
        <Text style={styles.formEyebrow}>LIVE METRICS</Text>
        {user.role === "customer" && (
          <View style={styles.metricsRow}>
            <Metric value={metrics.equipment_count ?? 0} label="registered equipment" />
            <Metric value={metrics.active_requests ?? 0} label="active requests" color={C.orange} />
            <Metric value={metrics.resolved_cases ?? 0} label="resolved cases" color={C.green} />
          </View>
        )}
        {user.role === "technician" && (
          <View style={styles.metricsRow}>
            <Metric value={metrics.assigned_count ?? 0} label="active assigned" color={C.orange} />
            <Metric value={metrics.pending_review_count ?? 0} label="pending review" color={C.yellow} />
            <Metric value={metrics.resolved_cases ?? 0} label="resolved" color={C.green} />
            <Metric value={metrics.contributions ?? 0} label="KB signals" color={C.blue} />
          </View>
        )}
        {user.role === "senior" && (
          <View style={styles.metricsRow}>
            <Metric value={metrics.pending_case_reviews ?? 0} label="cases to review" color={C.yellow} />
            <Metric value={metrics.pending_solution_reviews ?? 0} label="solution signals" color={C.orange} />
            <Metric value={metrics.unresolved_count ?? 0} label="open/active cases" color={C.blue} />
            <Metric value={metrics.verified_solutions ?? 0} label="verified KB" color={C.green} />
          </View>
        )}
        {user.role === "manager" && (
          <View style={styles.metricsRow}>
            <Metric value={metrics.total_cases ?? 0} label="total cases" />
            <Metric value={metrics.open_cases ?? 0} label="unassigned" color={C.red} />
            <Metric value={metrics.in_progress_cases ?? 0} label="in progress" color={C.orange} />
            <Metric value={`${metrics.successful_rate ?? 0}%`} label="resolved rate" color={C.green} />
          </View>
        )}
      </Card>

      {/* Customer Equipment Preview */}
      {user.role === "customer" && (
        <View>
          <SectionTitle
            eyebrow="ASSETS"
            title="Registered equipment"
            action={
              <Pressable onPress={onOpenEquipment}>
                <Text style={local.link}>Manage all</Text>
              </Pressable>
            }
          />
          {(data?.equipment || []).length === 0 ? (
            <Card>
              <EmptyState
                icon="devices"
                title="No equipment registered"
                copy="Register your AC, appliance, electrical, industrial, or IT equipment to request service."
                action={<Button label="Register Equipment" icon="plus" small onPress={onOpenEquipment} />}
              />
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {(data.equipment as EquipmentItem[]).slice(0, 3).map((eq) => (
                <Card key={eq.id}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{eq.brand} {eq.equipment_type}</Text>
                      <Text style={local.itemSub}>
                        {eq.category_name} · {eq.model || "No model"} {eq.location ? `· ${eq.location}` : ""}
                      </Text>
                    </View>
                    <Status label={`${eq.service_count ?? 0} cases`} color={C.blue} />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Manager Pending Assignments & Workload */}
      {user.role === "manager" && (
        <>
          <View>
            <SectionTitle eyebrow="DISPATCH QUEUE" title="Pending assignments" />
            {(data?.pending_assignments || []).length === 0 ? (
              <Card>
                <EmptyState icon="check-all" title="No unassigned requests" copy="All open service requests have been assigned." />
              </Card>
            ) : (
              <View style={{ gap: 10 }}>
                {(data.pending_assignments as ServiceCaseItem[]).map((c) => (
                  <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                    <Card accent>
                      <View style={local.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={local.itemTitle}>{c.case_number} · {c.equipment_type}</Text>
                          <Text style={local.itemSub}>{c.customer_name || "Customer"} · {c.category_name}</Text>
                          <Text style={local.descPreview} numberOfLines={2}>{c.problem_description}</Text>
                        </View>
                        <Status label={c.priority} color={statusColor(c.priority)} />
                      </View>
                    </Card>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {(data?.category_distribution || []).length > 0 && (
            <Card>
              <Text style={styles.formEyebrow}>CATEGORY DISTRIBUTION</Text>
              {(data.category_distribution as any[]).map((cat) => (
                <View key={cat.category_id} style={local.distRow}>
                  <Text style={local.distName}>{cat.name}</Text>
                  <Text style={local.distCount}>{cat.count}</Text>
                </View>
              ))}
            </Card>
          )}

          {(data?.technician_workload || []).length > 0 && (
            <Card>
              <Text style={styles.formEyebrow}>TECHNICIAN WORKLOAD</Text>
              {(data.technician_workload as any[]).map((t) => (
                <View key={t.technician_id} style={local.distRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={local.distName}>{t.name}</Text>
                    <Text style={local.itemSub}>{t.role.toUpperCase()}</Text>
                  </View>
                  <Text style={local.distCount}>{t.active_cases} active · {t.resolved_cases} done</Text>
                </View>
              ))}
            </Card>
          )}
        </>
      )}

      {/* Senior Technician Pending Review Cases */}
      {user.role === "senior" && (
        <View>
          <SectionTitle eyebrow="VERIFICATION QUEUE" title="Cases awaiting senior review" />
          {(data?.pending_review_cases || []).length === 0 ? (
            <Card>
              <EmptyState icon="shield-check" title="No cases waiting review" copy="Submitted technician resolutions will appear here." />
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {(data.pending_review_cases as ServiceCaseItem[]).map((c) => (
                <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                  <Card accent>
                    <View style={local.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={local.itemTitle}>{c.case_number} · {c.equipment_type}</Text>
                        <Text style={local.itemSub}>Tech: {c.technician_name || c.technician || "Assigned"} · {c.actual_diagnosis || "Pending"}</Text>
                      </View>
                      <Status label="PENDING REVIEW" color={C.yellow} />
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Active Jobs / Cases */}
      <View>
        <SectionTitle
          eyebrow={user.role === "customer" ? "ACTIVE REQUESTS" : "ACTIVE SERVICE WORK"}
          title={user.role === "technician" ? "Assigned to you" : "Current active cases"}
          action={
            <Pressable onPress={onOpenCases}>
              <Text style={local.link}>View all</Text>
            </Pressable>
          }
        />
        {activeJobs.length === 0 ? (
          <Card>
            <EmptyState
              icon="clipboard-outline"
              title="No active cases"
              copy={
                user.role === "customer"
                  ? "Your active service requests will appear here."
                  : "Assigned or active service cases will appear here."
              }
            />
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {activeJobs.slice(0, 4).map((c) => (
              <Pressable key={c.id} onPress={() => onOpenCase(c.id)}>
                <Card accent={c.status === "ASSIGNED" || c.status === "IN_PROGRESS"}>
                  <View style={local.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={local.itemTitle}>{c.case_number} · {c.brand} {c.equipment_type}</Text>
                      <Text style={local.itemSub}>
                        {c.category_name} {c.technician_name ? `· Tech: ${c.technician_name}` : "· Unassigned"}
                      </Text>
                      <Text style={local.descPreview} numberOfLines={2}>{c.problem_description}</Text>
                    </View>
                    <Status label={c.status} color={statusColor(c.status)} />
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Recent Activity */}
      <View>
        <SectionTitle eyebrow="HISTORY" title="Recent case activity" />
        <Card>
          {recentCases.length === 0 ? (
            <EmptyState icon="history" title="No case history yet" copy="Completed and recent cases will appear here." />
          ) : (
            recentCases.slice(0, 5).map((c, idx) => (
              <Pressable
                key={c.id}
                onPress={() => onOpenCase(c.id)}
                style={[local.recentRow, idx > 0 && local.recentBorder]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={local.itemTitle}>{c.case_number} · {c.actual_diagnosis || c.equipment_type}</Text>
                  <Text style={local.itemSub}>{c.brand} {c.model} · {c.status}</Text>
                </View>
                <Icon name="chevron-right" size={18} color={C.muted} />
              </Pressable>
            ))
          )}
        </Card>
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  greetingRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  greetingSmall: { color: C.orange, fontSize: 11, fontWeight: "900", letterSpacing: 1.3, marginBottom: 5 },
  greetingTitle: { color: C.text, fontSize: 25, fontWeight: "900", letterSpacing: -0.7 },
  greetingCopy: { color: C.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  actionRow: { flexDirection: "row", gap: 10 },
  link: { color: C.orange, fontSize: 12, fontWeight: "800" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  itemTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  itemSub: { color: C.muted, fontSize: 12, marginTop: 3 },
  descPreview: { color: C.soft, fontSize: 12, marginTop: 6, lineHeight: 17 },
  distRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#232B35",
  },
  distName: { color: C.soft, fontSize: 13, fontWeight: "700" },
  distCount: { color: C.orange, fontSize: 12, fontWeight: "800" },
  recentRow: { flexDirection: "row", alignItems: "center", paddingVertical: 11, gap: 10 },
  recentBorder: { borderTopWidth: 1, borderTopColor: "#212A35" },
});
