
package com.servicevault.controller;

import com.servicevault.entity.Symptom;
import com.servicevault.repository.SymptomRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/diagnosis")
public class DiagnosisController {

    private final SymptomRepository symptomRepository;

    public DiagnosisController(SymptomRepository symptomRepository) {
        this.symptomRepository = symptomRepository;
    }

    private static final Map<String, List<String>> KEYWORDS = Map.ofEntries(

        Map.entry("no-cooling",
                List.of("no cooling", "not cooling", "doesn't cool")),

        Map.entry("reduced-cooling",
                List.of("cooling drops", "cooling decreases",
                        "less cooling", "weak cooling")),

        Map.entry("compressor-stops",
                List.of("compressor stops", "compressor shuts",
                        "compressor off")),

        Map.entry("outdoor-overheating",
                List.of("outdoor unit hot",
                        "outdoor unit becomes very hot",
                        "overheating", "very hot")),

        Map.entry("delayed-cooling",
                List.of("10 minutes", "ten minutes",
                        "after a while", "delayed")),

        Map.entry("indoor-no-power",
                List.of("indoor unit not", "no power",
                        "won't turn on")),

        Map.entry("water-leakage",
                List.of("water leak", "leaking water", "dripping")),

        Map.entry("unusual-noise",
                List.of("noise", "rattling", "buzzing", "sound")),

        Map.entry("compressor-cycling",
                List.of("cycling", "cycles", "frequently stops")),

        Map.entry("high-energy",
                List.of("high energy", "electricity bill",
                        "consumption")),

        Map.entry("weak-airflow",
                List.of("weak airflow", "low airflow",
                        "airflow is weak")),

        Map.entry("foul-odor",
                List.of("bad smell", "odor", "smell")),

        Map.entry("sensor-error",
                List.of("sensor", "thermostat", "error code")),

        Map.entry("fan-not-running",
                List.of("fan not", "fan stopped", "outdoor fan")),

        Map.entry("vibration",
                List.of("vibration", "vibrating", "shaking"))
    );

    @PostMapping("/extract")
    public ResponseEntity<Map<String, Object>> extractSymptoms(
            @RequestBody Map<String, Object> request) {

        Object descriptionValue = request.get("description");

        if (!(descriptionValue instanceof String description)
                || description.trim().length() < 8) {

            return ResponseEntity.badRequest().body(
                    Map.of("detail",
                            "Description must contain at least 8 characters")
            );
        }

        String normalized = description.toLowerCase(Locale.ROOT);

        Set<String> matchedIds = new LinkedHashSet<>();

        // Match canonical symptom keywords.
        KEYWORDS.forEach((symptomId, keywords) -> {
            boolean matched = keywords.stream()
                    .anyMatch(normalized::contains);

            if (matched) {
                matchedIds.add(symptomId);
            }
        });

        // Original fallback rule:
        // If compressor is mentioned, add compressor-stops.
        if (normalized.contains("compressor")
                && !matchedIds.contains("compressor-stops")) {

            matchedIds.add("compressor-stops");
        }

        // Original fallback rule:
        // Outdoor + hot implies outdoor overheating.
        if (normalized.contains("outdoor")
                && normalized.contains("hot")
                && !matchedIds.contains("outdoor-overheating")) {

            matchedIds.add("outdoor-overheating");
        }

        // Default fallback when no keywords match.
        if (matchedIds.isEmpty()) {
            matchedIds.add("reduced-cooling");
        }

        List<Map<String, String>> extractedSymptoms =
                new ArrayList<>();

        for (String id : matchedIds) {

            Optional<Symptom> symptom =
                    symptomRepository.findById(id);

            symptom.ifPresent(value ->
                    extractedSymptoms.add(Map.of(
                            "id", value.getId(),
                            "label", value.getLabel()
                    ))
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("symptoms", extractedSymptoms);
        response.put("source", "fallback");
        response.put("note",
                "Symptoms are observations, not a final diagnosis.");

        return ResponseEntity.ok(response);
    }
}
