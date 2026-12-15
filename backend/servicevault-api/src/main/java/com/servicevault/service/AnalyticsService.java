package com.servicevault.service;

import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class AnalyticsService {

    private static final Set<String> ACTIVE_STATUSES = Set.of(
            "OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS", "PENDING_REVIEW"
    );

    private final ServiceCaseRepository caseRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final HistoricalCaseRepository historicalCaseRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final UserRepository userRepository;

    public AnalyticsService(
            ServiceCaseRepository caseRepository,
            TechnicianSolutionRepository solutionRepository,
            HistoricalCaseRepository historicalCaseRepository,
            EquipmentCategoryRepository categoryRepository,
            KnowledgeArticleRepository articleRepository,
            UserRepository userRepository) {
        this.caseRepository = caseRepository;
        this.solutionRepository = solutionRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.categoryRepository = categoryRepository;
        this.articleRepository = articleRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAnalytics() {
        List<ServiceCase> cases = caseRepository.findAllByOrderByCreatedAtDesc();
        List<TechnicianSolution> solutions = solutionRepository.findAll();

        Map<String, Long> statusCounts = new LinkedHashMap<>();
        for (String st : List.of("OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS", "PENDING_REVIEW", "RESOLVED", "CLOSED")) {
            statusCounts.put(st, 0L);
        }
        Map<String, Long> priorityCounts = new LinkedHashMap<>();
        for (String pr : List.of("LOW", "MEDIUM", "HIGH", "CRITICAL")) {
            priorityCounts.put(pr, 0L);
        }
        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        Map<String, Integer> problemCounts = new HashMap<>();

        long successfulResolved = 0;
        long totalMinutes = 0;
        long timedCount = 0;

        for (ServiceCase sc : cases) {
            statusCounts.merge(sc.getStatus(), 1L, Long::sum);
            priorityCounts.merge(sc.getPriority() != null ? sc.getPriority() : "MEDIUM", 1L, Long::sum);
            categoryCounts.merge(sc.getCategoryId(), 1L, Long::sum);

            if ("RESOLVED".equals(sc.getStatus()) || "CLOSED".equals(sc.getStatus()) || sc.isSuccessful()) {
                successfulResolved++;
            }
            if (sc.getResolutionMinutes() != null && sc.getResolutionMinutes() > 0) {
                totalMinutes += sc.getResolutionMinutes();
                timedCount++;
            }

            String label = sc.getActualDiagnosis();
            if (label == null || label.isBlank()) {
                label = sc.getEquipmentType() + " (" + sc.getStatus() + ")";
            }
            problemCounts.merge(label, 1, Integer::sum);
        }

        Map<String, String> catNames = new LinkedHashMap<>();
        for (EquipmentCategory cat : categoryRepository.findByActiveTrueOrderByDisplayOrderAsc()) {
            catNames.put(cat.getId(), cat.getName());
        }

        List<Map<String, Object>> categoryDistribution = categoryCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category_id", e.getKey());
                    m.put("name", catNames.getOrDefault(e.getKey(), e.getKey()));
                    m.put("count", e.getValue());
                    return m;
                }).toList();

        List<User> staff = userRepository.findByRoleInOrderByNameAsc(List.of(User.Role.TECHNICIAN, User.Role.SENIOR))
                .stream().filter(User::isActive).toList();
        List<Map<String, Object>> technicianWorkload = staff.stream().map(t -> {
            long active = cases.stream()
                    .filter(c -> c.getTechnician() != null && t.getId().equals(c.getTechnician().getId()))
                    .filter(c -> ACTIVE_STATUSES.contains(c.getStatus()))
                    .count();
            long resolved = cases.stream()
                    .filter(c -> c.getTechnician() != null && t.getId().equals(c.getTechnician().getId()))
                    .filter(c -> "RESOLVED".equals(c.getStatus()) || "CLOSED".equals(c.getStatus()))
                    .count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("technician_id", t.getId());
            m.put("name", t.getName());
            m.put("email", t.getEmail());
            m.put("role", t.getRole().name().toLowerCase(Locale.ROOT));
            m.put("active_cases", active);
            m.put("resolved_cases", resolved);
            return m;
        }).toList();

        List<Map<String, Object>> commonProblems = problemCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(6)
                .map(entry -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", entry.getKey());
                    item.put("count", entry.getValue());
                    return item;
                }).toList();

        long pendingSolutions = solutions.stream()
                .filter(s -> "pending".equalsIgnoreCase(s.getStatus()))
                .count();
        long verifiedSolutions = solutions.stream()
                .filter(TechnicianSolution::isVerified)
                .count();
        long resolvedOrClosed = statusCounts.get("RESOLVED") + statusCounts.get("CLOSED");
        int successfulRate = cases.isEmpty()
                ? 0
                : (int) Math.round((double) successfulResolved / cases.size() * 100);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("total_cases", cases.size());
        response.put("open_cases", statusCounts.get("OPEN"));
        response.put("in_progress_cases", statusCounts.get("ASSIGNED") + statusCounts.get("IN_PROGRESS") + statusCounts.get("WAITING_FOR_PARTS"));
        response.put("pending_review_cases", statusCounts.get("PENDING_REVIEW"));
        response.put("resolved_cases", resolvedOrClosed);
        response.put("successful_rate", successfulRate);
        response.put("avg_resolution_minutes", timedCount == 0 ? 0 : Math.round((double) totalMinutes / timedCount));
        response.put("contributions", solutions.size());
        response.put("verified_solutions", verifiedSolutions);
        response.put("unverified_solutions", pendingSolutions);
        response.put("published_articles", articleRepository.findByStatusOrderByCreatedAtDesc("PUBLISHED").size());
        response.put("historical_reference_count", historicalCaseRepository.count());
        response.put("status_breakdown", statusCounts);
        response.put("priority_breakdown", priorityCounts);
        response.put("category_distribution", categoryDistribution);
        response.put("technician_workload", technicianWorkload);
        response.put("common_problems", commonProblems);
        return response;
    }
}
