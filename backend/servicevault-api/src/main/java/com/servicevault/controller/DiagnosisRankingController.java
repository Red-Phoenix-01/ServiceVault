package com.servicevault.controller;

import com.servicevault.service.DiagnosisRankingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/diagnosis")
public class DiagnosisRankingController {

    private final DiagnosisRankingService rankingService;

    public DiagnosisRankingController(DiagnosisRankingService rankingService) {
        this.rankingService = rankingService;
    }

    @PostMapping("/rank")
    public ResponseEntity<?> rankDiagnosis(@RequestBody Map<String, Object> request) {
        String categoryId = request.get("category_id") instanceof String c ? c : null;
        String equipmentType = request.get("equipment_type") instanceof String et ? et : "";
        String brand = request.get("brand") instanceof String b ? b : "";
        String model = request.get("model") instanceof String m ? m : "";

        Object symptomsObject = request.get("symptoms");
        if (!(symptomsObject instanceof List<?>)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("detail", "Symptoms must be provided as a list."));
        }

        List<String> symptoms = ((List<?>) symptomsObject).stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .toList();

        List<String> customSymptoms = Collections.emptyList();
        if (request.get("custom_symptoms") instanceof List<?> customRaw) {
            customSymptoms = customRaw.stream()
                    .filter(String.class::isInstance)
                    .map(String.class::cast)
                    .toList();
        }

        Map<String, Object> result = rankingService.rank(
                categoryId, equipmentType, brand, model, symptoms, customSymptoms);
        return ResponseEntity.ok(result);
    }
}
