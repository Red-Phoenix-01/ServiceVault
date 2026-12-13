package com.servicevault.service;

import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class DashboardService {

    private static final Set<String> ACTIVE_STATUSES = Set.of(
            "OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS", "PENDING_REVIEW"
    );

    private final ServiceCaseRepository caseRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final EquipmentRepository equipmentRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final CaseService caseService;
    private final EquipmentService equipmentService;

    public DashboardService(
            ServiceCaseRepository caseRepository,
            TechnicianSolutionRepository solutionRepository,
            EquipmentRepository equipmentRepository,
            EquipmentCategoryRepository categoryRepository,
            KnowledgeArticleRepository articleRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            CaseService caseService,
            EquipmentService equipmentService) {
        this.caseRepository = caseRepository;
        this.solutionRepository = solutionRepository;
        this.equipmentRepository = equipmentRepository;
        this.categoryRepository = categoryRepository;
        this.articleRepository = articleRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.caseService = caseService;
        this.equipmentService = equipmentService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard(User currentUser) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("role", currentUser.getRole().name().toLowerCase(Locale.ROOT));

        Map<String, Object> notifications = notificationService.listForUser(currentUser);
        response.put("unread_notifications", notifications.get("unread_count"));
        List<?> notifItems = (List<?>) notifications.getOrDefault("items", List.of());
        response.put("notifications_preview", notifItems.stream().limit(5).toList());

        switch (currentUser.getRole()) {
            case CUSTOMER -> populateCustomerDashboard(currentUser, response);
            case TECHNICIAN -> populateTechnicianDashboard(currentUser, response);
            case SENIOR -> populateSeniorDashboard(currentUser, response);
            case MANAGER -> populateManagerDashboard(response);
        }
        return response;
    }

    private void populateCustomerDashboard(User customer, Map<String, Object> response) {
        List<Equipment> equipment = equipmentRepository.findByOwnerIdOrderByCreatedAtDesc(customer.getId());
        List<ServiceCase> cases = caseRepository.findByCustomerIdOrderByCreatedAtDesc(customer.getId());

        List<Map<String, Object>> activeCases = cases.stream()
                .filter(c -> ACTIVE_STATUSES.contains(c.getStatus()))
                .map(c -> caseService.mapCase(c, false))
                .toList();

        long resolvedCount = cases.stream()
                .filter(c -> "RESOLVED".equals(c.getStatus()) || "CLOSED".equals(c.getStatus()))
                .count();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("equipment_count", equipment.size());
        metrics.put("active_requests", activeCases.size());
        metrics.put("resolved_cases", resolvedCount);
        metrics.put("total_cases", cases.size());

        response.put("equipment", equipment.stream().limit(6).map(equipmentService::mapEquipment).toList());
        response.put("active_jobs", activeCases);
        response.put("recent_cases", cases.stream().limit(6).map(c -> caseService.mapCase(c, false)).toList());
        response.put("metrics", metrics);
    }

    private void populateTechnicianDashboard(User technician, Map<String, Object> response) {
        List<ServiceCase> assigned = caseRepository.findByTechnicianIdOrderByCreatedAtDesc(technician.getId());

        List<Map<String, Object>> activeJobs = assigned.stream()
                .filter(c -> List.of("ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS").contains(c.getStatus()))
                .map(c -> caseService.mapCase(c, false))
                .toList();

        long inProgress = assigned.stream().filter(c -> "IN_PROGRESS".equals(c.getStatus())).count();
        long waitingParts = assigned.stream().filter(c -> "WAITING_FOR_PARTS".equals(c.getStatus())).count();
        long pendingReview = assigned.stream().filter(c -> "PENDING_REVIEW".equals(c.getStatus())).count();
        long resolved = assigned.stream().filter(c -> "RESOLVED".equals(c.getStatus()) || "CLOSED".equals(c.getStatus())).count();
        long contributions = solutionRepository.findByTechnicianId(technician.getId()).size();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("assigned_count", activeJobs.size());
        metrics.put("in_progress_count", inProgress);
        metrics.put("waiting_parts_count", waitingParts);
        metrics.put("pending_review_count", pendingReview);
        metrics.put("resolved_cases", resolved);
        metrics.put("total_cases", assigned.size());
        metrics.put("contributions", contributions);

        response.put("active_jobs", activeJobs);
        response.put("recent_cases", assigned.stream().limit(6).map(c -> caseService.mapCase(c, false)).toList());
        response.put("metrics", metrics);
    }

    private void populateSeniorDashboard(User senior, Map<String, Object> response) {
        List<ServiceCase> allCases = caseRepository.findAllByOrderByCreatedAtDesc();
        List<ServiceCase> pendingReviewCases = allCases.stream()
                .filter(c -> "PENDING_REVIEW".equals(c.getStatus()))
                .toList();
        List<ServiceCase> unresolvedCases = allCases.stream()
                .filter(c -> List.of("OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS").contains(c.getStatus()))
                .toList();

        List<TechnicianSolution> allSolutions = solutionRepository.findAll();
        long pendingSolutions = allSolutions.stream()
                .filter(s -> "pending".equalsIgnoreCase(s.getStatus()))
                .count();
        long verifiedSolutions = allSolutions.stream()
                .filter(TechnicianSolution::isVerified)
                .count();
        long pendingArticles = articleRepository.findByStatusOrderByCreatedAtDesc("PENDING_REVIEW").size();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("pending_case_reviews", pendingReviewCases.size());
        metrics.put("pending_solution_reviews", pendingSolutions);
        metrics.put("pending_article_reviews", pendingArticles);
        metrics.put("pending_reviews", pendingReviewCases.size() + pendingSolutions + pendingArticles);
        metrics.put("unresolved_count", unresolvedCases.size());
        metrics.put("verified_solutions", verifiedSolutions);
        metrics.put("published_articles", articleRepository.findByStatusOrderByCreatedAtDesc("PUBLISHED").size());

        response.put("pending_review_cases", pendingReviewCases.stream().limit(8).map(c -> caseService.mapCase(c, false)).toList());
        response.put("active_jobs", unresolvedCases.stream().limit(6).map(c -> caseService.mapCase(c, false)).toList());
        response.put("recent_cases", allCases.stream().limit(6).map(c -> caseService.mapCase(c, false)).toList());
        response.put("metrics", metrics);
    }

    private void populateManagerDashboard(Map<String, Object> response) {
        List<ServiceCase> allCases = caseRepository.findAllByOrderByCreatedAtDesc();
        List<TechnicianSolution> solutions = solutionRepository.findAll();

        long openCases = allCases.stream().filter(c -> "OPEN".equals(c.getStatus())).count();
        long inProgressCases = allCases.stream()
                .filter(c -> List.of("ASSIGNED", "IN_PROGRESS", "WAITING_FOR_PARTS").contains(c.getStatus()))
                .count();
        long pendingCaseReviews = allCases.stream().filter(c -> "PENDING_REVIEW".equals(c.getStatus())).count();
        long resolvedCases = allCases.stream()
                .filter(c -> "RESOLVED".equals(c.getStatus()) || "CLOSED".equals(c.getStatus()))
                .count();
        long pendingSolutions = solutions.stream().filter(s -> "pending".equalsIgnoreCase(s.getStatus())).count();

        long completedDenominator = resolvedCases + pendingCaseReviews;
        int successfulRate = completedDenominator == 0
                ? 0
                : (int) Math.round((double) resolvedCases / completedDenominator * 100);

        Map<String, String> catNames = new LinkedHashMap<>();
        for (EquipmentCategory cat : categoryRepository.findByActiveTrueOrderByDisplayOrderAsc()) {
            catNames.put(cat.getId(), cat.getName());
        }
        Map<String, Long> catCounts = new LinkedHashMap<>();
        for (ServiceCase sc : allCases) {
            catCounts.merge(sc.getCategoryId(), 1L, Long::sum);
        }
        List<Map<String, Object>> categoryDistribution = catCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category_id", e.getKey());
                    m.put("name", catNames.getOrDefault(e.getKey(), e.getKey()));
                    m.put("count", e.getValue());
                    return m;
                }).toList();

        List<User> techs = userRepository.findByRoleInOrderByNameAsc(List.of(User.Role.TECHNICIAN, User.Role.SENIOR))
                .stream().filter(User::isActive).toList();
        List<Map<String, Object>> workload = techs.stream().map(t -> {
            long active = allCases.stream()
                    .filter(c -> c.getTechnician() != null && t.getId().equals(c.getTechnician().getId()))
                    .filter(c -> ACTIVE_STATUSES.contains(c.getStatus()))
                    .count();
            long done = allCases.stream()
                    .filter(c -> c.getTechnician() != null && t.getId().equals(c.getTechnician().getId()))
                    .filter(c -> "RESOLVED".equals(c.getStatus()) || "CLOSED".equals(c.getStatus()))
                    .count();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("technician_id", t.getId());
            m.put("name", t.getName());
            m.put("role", t.getRole().name().toLowerCase(Locale.ROOT));
            m.put("active_cases", active);
            m.put("resolved_cases", done);
            return m;
        }).toList();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("total_cases", allCases.size());
        metrics.put("open_cases", openCases);
        metrics.put("in_progress_cases", inProgressCases);
        metrics.put("pending_case_reviews", pendingCaseReviews);
        metrics.put("pending_reviews", pendingCaseReviews + pendingSolutions);
        metrics.put("resolved_cases", resolvedCases);
        metrics.put("successful_rate", successfulRate);
        metrics.put("active_technicians", techs.size());

        response.put("pending_assignments", allCases.stream()
                .filter(c -> "OPEN".equals(c.getStatus()))
                .limit(8)
                .map(c -> caseService.mapCase(c, false))
                .toList());
        response.put("active_jobs", allCases.stream()
                .filter(c -> ACTIVE_STATUSES.contains(c.getStatus()))
                .limit(6)
                .map(c -> caseService.mapCase(c, false))
                .toList());
        response.put("recent_cases", allCases.stream().limit(6).map(c -> caseService.mapCase(c, false)).toList());
        response.put("category_distribution", categoryDistribution);
        response.put("technician_workload", workload);
        response.put("metrics", metrics);
    }
}
