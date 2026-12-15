package com.servicevault.service;

import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class DiagnosisRankingService {

    private final CauseRepository causeRepository;
    private final HistoricalCaseRepository historicalCaseRepository;
    private final DiagnosticCheckRepository diagnosticCheckRepository;
    private final TechnicianSolutionRepository technicianSolutionRepository;
    private final SymptomRepository symptomRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final DiagnosisService diagnosisService;

    public DiagnosisRankingService(
            CauseRepository causeRepository,
            HistoricalCaseRepository historicalCaseRepository,
            DiagnosticCheckRepository diagnosticCheckRepository,
            TechnicianSolutionRepository technicianSolutionRepository,
            SymptomRepository symptomRepository,
            EquipmentCategoryRepository categoryRepository,
            DiagnosisService diagnosisService) {

        this.causeRepository = causeRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.diagnosticCheckRepository = diagnosticCheckRepository;
        this.technicianSolutionRepository = technicianSolutionRepository;
        this.symptomRepository = symptomRepository;
        this.categoryRepository = categoryRepository;
        this.diagnosisService = diagnosisService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> rank(
            String categoryIdInput,
            String equipmentType,
            String brand,
            String model,
            List<String> symptomIds,
            List<String> customSymptoms) {

        if ((symptomIds == null || symptomIds.isEmpty())
                && (customSymptoms == null || customSymptoms.isEmpty())) {
            throw new IllegalArgumentException("At least one symptom or observation is required.");
        }

        String categoryId = diagnosisService.resolveCategoryId(categoryIdInput, equipmentType);
        EquipmentCategory category = categoryRepository.findById(categoryId).orElse(null);

        List<String> safeIds = symptomIds != null ? symptomIds : Collections.emptyList();
        Set<String> requestedIds = new HashSet<>(safeIds);

        // Only evaluate symptoms belonging to this category (or valid canonical IDs for it)
        Map<String, Symptom> symptomMap = symptomRepository.findAllById(requestedIds).stream()
                .filter(s -> categoryId.equals(s.getCategoryId()))
                .collect(Collectors.toMap(Symptom::getId, s -> s));

        Set<String> inputIds = new HashSet<>(symptomMap.keySet());

        List<Map<String, Object>> inputSymptoms = new ArrayList<>();
        for (String id : safeIds.stream().distinct().toList()) {
            Symptom symptom = symptomMap.get(id);
            if (symptom != null) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", symptom.getId());
                item.put("label", symptom.getLabel());
                inputSymptoms.add(item);
            } else if (id.startsWith("manual-")) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", id);
                item.put("label", "Custom field observation");
                item.put("custom", true);
                inputSymptoms.add(item);
            }
        }
        if (customSymptoms != null) {
            for (String customText : customSymptoms) {
                if (customText != null && !customText.isBlank()) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", "custom-" + Math.abs(customText.trim().hashCode()));
                    item.put("label", customText.trim());
                    item.put("custom", true);
                    inputSymptoms.add(item);
                }
            }
        }

        List<Cause> categoryCauses = causeRepository.findByCategoryId(categoryId);
        List<HistoricalCase> allCases = historicalCaseRepository.findByCategoryId(categoryId);
        List<TechnicianSolution> allSolutions = technicianSolutionRepository.findAll().stream()
                .filter(s -> categoryId.equals(s.getCategoryId()) || (s.getCause() != null && categoryId.equals(s.getCause().getCategoryId())))
                .toList();
        List<DiagnosticCheck> allChecks = diagnosticCheckRepository.findByCategoryId(categoryId);

        List<Map<String, Object>> ranked = new ArrayList<>();

        if (!inputIds.isEmpty() && !categoryCauses.isEmpty()) {
            for (Cause cause : categoryCauses) {
                Set<String> matchedIds = cause.getSymptoms().stream()
                        .map(Symptom::getId)
                        .filter(inputIds::contains)
                        .collect(Collectors.toSet());

                if (matchedIds.isEmpty()) {
                    continue;
                }

                List<HistoricalCase> relatedCases = allCases.stream()
                        .filter(c -> c.getCause() != null && cause.getId().equals(c.getCause().getId()))
                        .filter(c -> c.getSymptoms().stream().anyMatch(s -> inputIds.contains(s.getId())))
                        .collect(Collectors.toList());

                long successfulCases = relatedCases.stream().filter(HistoricalCase::isSuccessful).count();

                List<TechnicianSolution> causeSolutions = allSolutions.stream()
                        .filter(s -> s.getCause() != null && cause.getId().equals(s.getCause().getId()))
                        .filter(TechnicianSolution::isVerified)
                        .collect(Collectors.toList());

                long verifiedSolutions = causeSolutions.size();

                double matchRatio = (double) matchedIds.size() / inputIds.size();
                double score = Math.min(
                        98,
                        60 * matchRatio
                                + Math.min(15, successfulCases * 5)
                                + Math.min(15, verifiedSolutions * 8)
                                + 15
                );
                int finalScore = (int) Math.round(score);

                String evidence = finalScore >= 70
                        ? "Strong"
                        : finalScore >= 45 ? "Moderate" : "Low-Moderate";

                List<String> matchedLabels = cause.getSymptoms().stream()
                        .filter(s -> matchedIds.contains(s.getId()))
                        .map(Symptom::getLabel)
                        .collect(Collectors.toList());

                List<String> why = List.of(
                        "Matches " + matchedIds.size() + " of " + inputIds.size() + " reported symptoms",
                        "Found in " + relatedCases.size() + " overlapping historical service cases",
                        successfulCases + " successful resolutions and " + verifiedSolutions + " verified technician signals"
                );

                List<Map<String, Object>> checks = allChecks.stream()
                        .filter(check -> check.getCauses().stream().anyMatch(c -> cause.getId().equals(c.getId())))
                        .map(check -> {
                            Map<String, Object> item = new LinkedHashMap<>();
                            item.put("id", check.getId());
                            item.put("name", check.getName());
                            item.put("prompt", check.getPrompt());
                            item.put("result", "");
                            return item;
                        }).collect(Collectors.toList());

                List<Map<String, Object>> caseItems = relatedCases.stream()
                        .limit(4)
                        .map(this::toCaseMap)
                        .collect(Collectors.toList());

                List<Map<String, Object>> solutionItems = causeSolutions.stream()
                        .map(this::toSolutionMap)
                        .collect(Collectors.toList());

                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", cause.getId());
                item.put("cause_id", cause.getId());
                item.put("name", cause.getName());
                item.put("description", cause.getDescription());
                item.put("failure_pattern", cause.getFailurePattern());
                item.put("compatibility", cause.getCompatibility());
                item.put("confidence", cause.getConfidence());
                item.put("score", finalScore);
                item.put("evidence", evidence);
                item.put("matched_symptoms", matchedLabels);
                item.put("why", why);
                item.put("checks", checks);
                item.put("cases", caseItems);
                item.put("solutions", solutionItems);

                item.put("_matched_count", matchedIds.size());
                item.put("_verified_count", verifiedSolutions);
                item.put("_successful_cases", successfulCases);
                item.put("_related_cases", relatedCases.size());

                ranked.add(item);
            }
        }

        ranked.sort(
                Comparator.comparingInt((Map<String, Object> item) -> (Integer) item.get("score")).reversed()
                        .thenComparing(Comparator.comparingInt((Map<String, Object> item) -> (Integer) item.get("_matched_count")).reversed())
                        .thenComparing(Comparator.comparingLong((Map<String, Object> item) -> (Long) item.get("_verified_count")).reversed())
                        .thenComparing(Comparator.comparingLong((Map<String, Object> item) -> (Long) item.get("_successful_cases")).reversed())
                        .thenComparing(Comparator.comparingInt((Map<String, Object> item) -> (Integer) item.get("_related_cases")).reversed())
                        .thenComparing(item -> String.valueOf(item.get("name")), String.CASE_INSENSITIVE_ORDER)
        );

        for (Map<String, Object> item : ranked) {
            item.remove("_matched_count");
            item.remove("_verified_count");
            item.remove("_successful_cases");
            item.remove("_related_cases");
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("category_id", categoryId);
        response.put("diagnostic_coverage", category != null ? category.getDiagnosticCoverage() : "TRIAGE_ONLY");
        response.put("coverage_note", category != null ? category.getCoverageNote()
                : "Conservative intake and field technician escalation.");
        response.put("recommended", ranked.isEmpty() ? null : ranked.get(0));
        response.put("alternatives", ranked.size() > 1
                ? ranked.subList(1, Math.min(5, ranked.size()))
                : Collections.emptyList());
        response.put("symptoms", inputSymptoms);
        response.put("method", ranked.isEmpty()
                ? "Conservative triage mode: no deterministic causes invented for this category/symptom combination. Use guided inspection or ServiceVault AI Assistant and record technician findings."
                : "Transparent evidence scoring: symptom overlap + historical success + verified technician evidence + equipment compatibility.");

        return response;
    }

    // Overload preserving backward compatibility
    @Transactional(readOnly = true)
    public Map<String, Object> rank(
            String equipmentType,
            String brand,
            String model,
            List<String> symptomIds) {
        return rank(null, equipmentType, brand, model, symptomIds, Collections.emptyList());
    }

    private Map<String, Object> toCaseMap(HistoricalCase serviceCase) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", serviceCase.getId());
        item.put("equipment_type", serviceCase.getEquipmentType());
        item.put("brand", serviceCase.getBrand());
        item.put("model", serviceCase.getModel());
        item.put("cause_id", serviceCase.getCause() == null ? null : serviceCase.getCause().getId());
        item.put("diagnosis", serviceCase.getDiagnosis());
        item.put("resolution", serviceCase.getResolution());
        item.put("successful", serviceCase.isSuccessful());
        item.put("symptoms", serviceCase.getSymptoms().stream().map(Symptom::getId).collect(Collectors.toList()));
        return item;
    }

    private Map<String, Object> toSolutionMap(TechnicianSolution solution) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", solution.getId());
        item.put("cause_id", solution.getCause() == null ? null : solution.getCause().getId());
        item.put("description", solution.getSolution());
        item.put("author", solution.getAuthor());
        item.put("upvotes", solution.getUpvotes());
        item.put("successful_resolutions", solution.getSuccessfulResolutions());
        item.put("verified", solution.isVerified());
        item.put("status", solution.getStatus());
        item.put("equipment_category", solution.getEquipmentCategory());
        item.put("technician_notes", solution.getTechnicianNotes());
        return item;
    }
}
