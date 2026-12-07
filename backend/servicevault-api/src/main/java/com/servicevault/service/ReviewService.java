
package com.servicevault.service;

import com.servicevault.entity.TechnicianSolution;
import com.servicevault.repository.TechnicianSolutionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ReviewService {

    private final TechnicianSolutionRepository solutionRepository;

    public ReviewService(
            TechnicianSolutionRepository solutionRepository) {
        this.solutionRepository = solutionRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPendingReviews() {

        List<TechnicianSolution> pending =
                solutionRepository.findAll()
                        .stream()
                        .filter(solution ->
                                "pending".equalsIgnoreCase(
                                        solution.getStatus()))
                        .sorted(Comparator.comparing(
                                TechnicianSolution::getCreatedAt,
                                Comparator.nullsLast(Comparator.reverseOrder())))
                        .toList();

        List<Map<String, Object>> items = pending.stream()
                .map(this::mapSolution)
                .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", items);
        response.put("count", items.size());

        return response;
    }

    @Transactional
    public Map<String, Object> reviewSolution(
            String solutionId,
            Map<String, String> payload) {

        String action = payload.get("action");
        String note = payload.getOrDefault("note", "");

        if (action == null ||
                !List.of("verify", "modify", "unreliable")
                        .contains(action)) {
            throw new IllegalArgumentException(
                    "Unsupported review action");
        }

        TechnicianSolution solution =
                solutionRepository.findById(solutionId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Solution not found"));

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
        solution.setReviewNote(note);
        solution.setReviewedAt(LocalDateTime.now());

        TechnicianSolution saved =
                solutionRepository.save(solution);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("item", mapSolution(saved));
        response.put("message", "Review action saved.");

        return response;
    }

    private Map<String, Object> mapSolution(
            TechnicianSolution solution) {

        Map<String, Object> item = new LinkedHashMap<>();

        item.put("id", solution.getId());
        item.put("description", solution.getSolution());
        item.put("cause_id", solution.getCause().getId());
        item.put("author", solution.getAuthor());
        item.put("upvotes", solution.getUpvotes());
        item.put("successful_resolutions",
                solution.getSuccessfulResolutions());
        item.put("verified", solution.isVerified());
        item.put("status", solution.getStatus());
        item.put("equipment_category",
                solution.getEquipmentCategory());
        item.put("technician_notes",
                solution.getTechnicianNotes());
        item.put("review_note", solution.getReviewNote());
        item.put("created_at", solution.getCreatedAt());
        item.put("reviewed_at", solution.getReviewedAt());
        item.put("case_id",
                solution.getServiceCase() != null
                        ? solution.getServiceCase().getId()
                        : null);

        return item;
    }
}
