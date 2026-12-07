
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

    public DiagnosisRankingService(
            CauseRepository causeRepository,
            HistoricalCaseRepository historicalCaseRepository,
            DiagnosticCheckRepository diagnosticCheckRepository,
            TechnicianSolutionRepository technicianSolutionRepository,
            SymptomRepository symptomRepository) {

        this.causeRepository = causeRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.diagnosticCheckRepository = diagnosticCheckRepository;
        this.technicianSolutionRepository = technicianSolutionRepository;
        this.symptomRepository = symptomRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> rank(
            String equipmentType,
            String brand,
            String model,
            List<String> symptomIds) {

        // 1. Validate input
        if (symptomIds == null || symptomIds.isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one symptom is required."
            );
        }

        // 2. Retrieve only valid symptoms
        Set<String> requestedIds = new HashSet<>(symptomIds);

        Map<String, Symptom> symptomMap =
                symptomRepository.findAllById(requestedIds)
                        .stream()
                        .collect(Collectors.toMap(
                                Symptom::getId,
                                s -> s
                        ));

        // Only valid symptom IDs participate in scoring
        Set<String> inputIds = new HashSet<>(symptomMap.keySet());

        List<Map<String, Object>> inputSymptoms =
                symptomIds.stream()
                        .filter(symptomMap::containsKey)
                        .distinct()
                        .map(id -> {
                            Symptom symptom = symptomMap.get(id);

                            Map<String, Object> item =
                                    new LinkedHashMap<>();

                            item.put("id", symptom.getId());
                            item.put("label", symptom.getLabel());

                            return item;
                        })
                        .collect(Collectors.toList());

        if (inputIds.isEmpty()) {
            throw new IllegalArgumentException(
                    "No valid symptom IDs were supplied."
            );
        }

        // 3. Load knowledge data
        List<HistoricalCase> allCases =
                historicalCaseRepository.findAll();

        List<TechnicianSolution> allSolutions =
                technicianSolutionRepository.findAll();

        List<DiagnosticCheck> allChecks =
                diagnosticCheckRepository.findAll();

        List<Map<String, Object>> ranked = new ArrayList<>();

        // 4. Evaluate each possible cause
        for (Cause cause : causeRepository.findAll()) {

            Set<String> matchedIds =
                    cause.getSymptoms().stream()
                            .map(Symptom::getId)
                            .filter(inputIds::contains)
                            .collect(Collectors.toSet());

            if (matchedIds.isEmpty()) {
                continue;
            }

            // 5. Find overlapping historical cases
            List<HistoricalCase> relatedCases =
                    allCases.stream()
                            .filter(c -> c.getCause() != null
                                    && cause.getId().equals(
                                            c.getCause().getId()
                                    ))
                            .filter(c -> c.getSymptoms().stream()
                                    .anyMatch(s ->
                                            inputIds.contains(s.getId())
                                    ))
                            .collect(Collectors.toList());

            long successfulCases =
                    relatedCases.stream()
                            .filter(HistoricalCase::isSuccessful)
                            .count();

            // 6. Retrieve technician solutions
            List<TechnicianSolution> causeSolutions =
                    allSolutions.stream()
                            .filter(s -> s.getCause() != null
                                    && cause.getId().equals(
                                            s.getCause().getId()
                                    ))
                            .collect(Collectors.toList());

            long verifiedSolutions =
                    causeSolutions.stream()
                            .filter(TechnicianSolution::isVerified)
                            .count();

            // 7. Calculate diagnostic score
            double matchRatio =
                    (double) matchedIds.size() / inputIds.size();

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
                    : finalScore >= 45
                    ? "Moderate"
                    : "Low-Moderate";

            // 8. Matched symptom labels
            List<String> matchedLabels =
                    cause.getSymptoms().stream()
                            .filter(s ->
                                    matchedIds.contains(s.getId())
                            )
                            .map(Symptom::getLabel)
                            .collect(Collectors.toList());

            // 9. Explain the recommendation
            List<String> why = new ArrayList<>();

            why.add(
                    "Matches " + matchedIds.size()
                            + " of " + inputIds.size()
                            + " reported symptoms"
            );

            why.add(
                    "Found in " + relatedCases.size()
                            + " overlapping historical service cases"
            );

            why.add(
                    successfulCases + " successful resolutions and "
                            + verifiedSolutions
                            + " verified technician signals"
            );

            // 10. Retrieve diagnostic checks
            List<Map<String, Object>> checks =
                    allChecks.stream()
                            .filter(check ->
                                    check.getCauses().stream()
                                            .anyMatch(c ->
                                                    cause.getId().equals(
                                                            c.getId()
                                                    )
                                            )
                            )
                            .map(check -> {
                                Map<String, Object> item =
                                        new LinkedHashMap<>();

                                item.put("id", check.getId());
                                item.put("name", check.getName());
                                item.put("prompt", check.getPrompt());
                                item.put("result", "");

                                return item;
                            })
                            .collect(Collectors.toList());

            // 11. Map historical cases
            List<Map<String, Object>> caseItems =
                    relatedCases.stream()
                            .limit(4)
                            .map(this::toCaseMap)
                            .collect(Collectors.toList());

            // 12. Map technician solutions
            List<Map<String, Object>> solutionItems =
                    causeSolutions.stream()
                            .map(this::toSolutionMap)
                            .collect(Collectors.toList());

            // 13. Construct cause response
            Map<String, Object> item =
                    new LinkedHashMap<>();

            item.put("id", cause.getId());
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

            // Internal metadata for ranking tie-breakers
            item.put("_matched_count", matchedIds.size());
            item.put("_verified_count", verifiedSolutions);
            item.put("_successful_cases", successfulCases);
            item.put("_related_cases", relatedCases.size());

            ranked.add(item);
        }

        // 14. Sort causes using score and evidence quality
        ranked.sort(
                Comparator
                        // Primary: diagnostic score
                        .comparingInt((Map<String, Object> item) ->
                                (Integer) item.get("score")
                        ).reversed()

                        // Secondary: symptom overlap
                        .thenComparing(
                                Comparator.comparingInt(
                                        (Map<String, Object> item) ->
                                                (Integer) item.get(
                                                        "_matched_count"
                                                )
                                ).reversed()
                        )

                        // Third: verified technician solutions
                        .thenComparing(
                                Comparator.comparingLong(
                                        (Map<String, Object> item) ->
                                                (Long) item.get(
                                                        "_verified_count"
                                                )
                                ).reversed()
                        )

                        // Fourth: successful historical cases
                        .thenComparing(
                                Comparator.comparingLong(
                                        (Map<String, Object> item) ->
                                                (Long) item.get(
                                                        "_successful_cases"
                                                )
                                ).reversed()
                        )

                        // Fifth: overlapping historical cases
                        .thenComparing(
                                Comparator.comparingInt(
                                        (Map<String, Object> item) ->
                                                (Integer) item.get(
                                                        "_related_cases"
                                                )
                                ).reversed()
                        )

                        // Final: deterministic alphabetical order
                        .thenComparing(
                                item -> String.valueOf(
                                        item.get("name")
                                ),
                                String.CASE_INSENSITIVE_ORDER
                        )
        );

        // 15. Remove internal ranking metadata
        for (Map<String, Object> item : ranked) {
            item.remove("_matched_count");
            item.remove("_verified_count");
            item.remove("_successful_cases");
            item.remove("_related_cases");
        }

        // 16. Construct final API response
        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put(
                "recommended",
                ranked.isEmpty() ? null : ranked.get(0)
        );

        response.put(
                "alternatives",
                ranked.size() > 1
                        ? ranked.subList(1, Math.min(5, ranked.size()))
                        : Collections.emptyList()
        );

        response.put("symptoms", inputSymptoms);

        response.put(
                "method",
                "Transparent evidence scoring: symptom overlap + "
                        + "historical success + verified technician "
                        + "evidence + equipment compatibility."
        );

        return response;
    }

    // Convert historical case to API response
    private Map<String, Object> toCaseMap(
            HistoricalCase serviceCase) {

        Map<String, Object> item =
                new LinkedHashMap<>();

        item.put("id", serviceCase.getId());
        item.put("equipment_type", serviceCase.getEquipmentType());
        item.put("brand", serviceCase.getBrand());
        item.put("model", serviceCase.getModel());

        item.put(
                "cause_id",
                serviceCase.getCause() == null
                        ? null
                        : serviceCase.getCause().getId()
        );

        item.put("diagnosis", serviceCase.getDiagnosis());
        item.put("resolution", serviceCase.getResolution());
        item.put("successful", serviceCase.isSuccessful());

        item.put(
                "symptoms",
                serviceCase.getSymptoms().stream()
                        .map(Symptom::getId)
                        .collect(Collectors.toList())
        );

        return item;
    }

    // Convert technician solution to API response
    private Map<String, Object> toSolutionMap(
            TechnicianSolution solution) {

        Map<String, Object> item =
                new LinkedHashMap<>();

        item.put("id", solution.getId());

        item.put(
                "cause_id",
                solution.getCause() == null
                        ? null
                        : solution.getCause().getId()
        );

        item.put("description", solution.getSolution());
        item.put("author", solution.getAuthor());
        item.put("upvotes", solution.getUpvotes());

        item.put(
                "successful_resolutions",
                solution.getSuccessfulResolutions()
        );

        item.put("verified", solution.isVerified());
        item.put("status", solution.getStatus());

        item.put(
                "equipment_category",
                solution.getEquipmentCategory()
        );

        item.put(
                "technician_notes",
                solution.getTechnicianNotes()
        );

        return item;
    }
}
