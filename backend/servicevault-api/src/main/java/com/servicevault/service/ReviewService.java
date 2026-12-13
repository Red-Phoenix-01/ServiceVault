package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class ReviewService {

    private final TechnicianSolutionRepository solutionRepository;
    private final ServiceCaseRepository caseRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final ReviewRecordRepository reviewRecordRepository;
    private final CaseService caseService;
    private final KnowledgeService knowledgeService;
    private final NotificationService notificationService;

    public ReviewService(
            TechnicianSolutionRepository solutionRepository,
            ServiceCaseRepository caseRepository,
            KnowledgeArticleRepository articleRepository,
            ReviewRecordRepository reviewRecordRepository,
            CaseService caseService,
            KnowledgeService knowledgeService,
            NotificationService notificationService) {
        this.solutionRepository = solutionRepository;
        this.caseRepository = caseRepository;
        this.articleRepository = articleRepository;
        this.reviewRecordRepository = reviewRecordRepository;
        this.caseService = caseService;
        this.knowledgeService = knowledgeService;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPendingReviews() {
        List<TechnicianSolution> pendingSolutions = solutionRepository.findAll().stream()
                .filter(solution -> "pending".equalsIgnoreCase(solution.getStatus()))
                .sorted(Comparator.comparing(
                        TechnicianSolution::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        List<Map<String, Object>> solutionItems = pendingSolutions.stream()
                .map(this::mapSolution)
                .toList();

        List<Map<String, Object>> pendingCases = caseRepository.findByStatusOrderByCreatedAtDesc("PENDING_REVIEW")
                .stream()
                .map(c -> caseService.mapCase(c, false))
                .toList();

        List<Map<String, Object>> pendingArticles = articleRepository
                .findByStatusOrderByCreatedAtDesc("PENDING_REVIEW")
                .stream()
                .map(knowledgeService::mapArticle)
                .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", solutionItems);
        response.put("pending_cases", pendingCases);
        response.put("pending_articles", pendingArticles);
        response.put("count", solutionItems.size() + pendingCases.size() + pendingArticles.size());
        return response;
    }

    @Transactional
    public Map<String, Object> reviewSolution(
            User reviewer,
            String solutionId,
            Map<String, String> payload) {

        String action = payload.get("action");
        String note = payload.getOrDefault("note", "");
        String editedDescription = payload.get("description");

        if (action == null || !List.of("verify", "modify", "unreliable").contains(action)) {
            throw new IllegalArgumentException("Unsupported review action");
        }

        TechnicianSolution solution = solutionRepository.findById(solutionId)
                .orElseThrow(() -> new ResourceNotFoundException("Solution not found"));

        if ("modify".equals(action) && editedDescription != null && !editedDescription.isBlank()) {
            solution.setSolution(editedDescription.trim());
        }

        solution.setStatus(
                action.equals("verify") ? "verified" :
                action.equals("modify") ? "modified" :
                "unreliable"
        );
        solution.setVerificationStatus(
                action.equals("verify") ? "VERIFIED" :
                action.equals("modify") ? "MODIFIED" :
                "UNRELIABLE"
        );
        solution.setVerified(action.equals("verify"));
        solution.setReviewer(reviewer);
        solution.setReviewNote(note);
        solution.setReviewedAt(LocalDateTime.now());

        TechnicianSolution saved = solutionRepository.save(solution);

        ReviewRecord record = new ReviewRecord();
        record.setTargetType("TECHNICIAN_SOLUTION");
        record.setTargetId(saved.getId());
        record.setReviewer(reviewer);
        record.setDecision(saved.getVerificationStatus());
        record.setNote(note);
        reviewRecordRepository.save(record);

        if (saved.getTechnician() != null) {
            notificationService.notify(
                    saved.getTechnician(),
                    "Solution Review: " + saved.getVerificationStatus(),
                    reviewer.getName() + " marked your solution as " + saved.getVerificationStatus()
                            + (note.isBlank() ? "." : ": " + note),
                    "SOLUTION_REVIEWED",
                    saved.getId()
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("item", mapSolution(saved));
        response.put("message", "Review action saved.");
        return response;
    }

    private Map<String, Object> mapSolution(TechnicianSolution solution) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", solution.getId());
        item.put("description", solution.getSolution());
        item.put("cause_id", solution.getCause().getId());
        item.put("category_id", solution.getCategoryId());
        item.put("author", solution.getAuthor());
        item.put("upvotes", solution.getUpvotes());
        item.put("successful_resolutions", solution.getSuccessfulResolutions());
        item.put("verified", solution.isVerified());
        item.put("status", solution.getStatus());
        item.put("equipment_category", solution.getEquipmentCategory());
        item.put("technician_notes", solution.getTechnicianNotes());
        item.put("review_note", solution.getReviewNote());
        item.put("created_at", solution.getCreatedAt());
        item.put("reviewed_at", solution.getReviewedAt());
        item.put("case_id", solution.getServiceCase() != null ? solution.getServiceCase().getId() : null);
        return item;
    }
}
