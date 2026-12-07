
package com.servicevault.service;

import com.servicevault.entity.Cause;
import com.servicevault.entity.Symptom;
import com.servicevault.entity.TechnicianSolution;
import com.servicevault.repository.CauseRepository;
import com.servicevault.repository.TechnicianSolutionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class KnowledgeService {

    private final CauseRepository causeRepository;
    private final TechnicianSolutionRepository solutionRepository;

    public KnowledgeService(
            CauseRepository causeRepository,
            TechnicianSolutionRepository solutionRepository) {
        this.causeRepository = causeRepository;
        this.solutionRepository = solutionRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getKnowledge() {

        List<Cause> causes = causeRepository.findAll();

        List<TechnicianSolution> solutions =
                solutionRepository.findAll()
                        .stream()
                        .sorted(Comparator.comparingInt(
                                TechnicianSolution::getSuccessfulResolutions
                        ).reversed())
                        .toList();

        List<Map<String, Object>> causeItems = causes.stream()
                .map(this::mapCause)
                .toList();

        List<Map<String, Object>> solutionItems = solutions.stream()
                .map(this::mapSolution)
                .toList();

        long verifiedCount = solutions.stream()
                .filter(TechnicianSolution::isVerified)
                .count();

        long pendingCount = solutions.stream()
                .filter(solution ->
                        "pending".equalsIgnoreCase(solution.getStatus()))
                .count();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("causes", causeItems);
        response.put("solutions", solutionItems);
        response.put("verified_count", verifiedCount);
        response.put("pending_count", pendingCount);

        return response;
    }

    private Map<String, Object> mapCause(Cause cause) {

        Map<String, Object> item = new LinkedHashMap<>();

        item.put("id", cause.getId());
        item.put("name", cause.getName());
        item.put("description", cause.getDescription());
        item.put("failure_pattern", cause.getFailurePattern());
        item.put("compatibility", cause.getCompatibility());
        item.put("confidence", cause.getConfidence());

        List<Map<String, Object>> symptoms = cause.getSymptoms()
                .stream()
                .map(symptom -> {
                    Map<String, Object> s = new LinkedHashMap<>();
                    s.put("id", symptom.getId());
                    s.put("label", symptom.getLabel());
                    return s;
                })
                .toList();

        item.put("symptoms", symptoms);

        return item;
    }

    private Map<String, Object> mapSolution(
            TechnicianSolution solution) {

        Map<String, Object> item = new LinkedHashMap<>();

        item.put("id", solution.getId());

        // Original API uses "description".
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
        item.put("created_at", solution.getCreatedAt());

        item.put("case_id",
                solution.getServiceCase() != null
                        ? solution.getServiceCase().getId()
                        : null);

        return item;
    }
}
