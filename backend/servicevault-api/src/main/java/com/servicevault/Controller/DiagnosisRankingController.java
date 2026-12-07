
package com.servicevault.controller;

import com.servicevault.service.DiagnosisRankingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/diagnosis")
public class DiagnosisRankingController {

    private final DiagnosisRankingService rankingService;

    public DiagnosisRankingController(
            DiagnosisRankingService rankingService) {
        this.rankingService = rankingService;
    }

    @PostMapping("/rank")
    public ResponseEntity<?> rankDiagnosis(
            @RequestBody Map<String, Object> request) {

        try {
            String equipmentType =
                    (String) request.getOrDefault("equipment_type", "");

            String brand =
                    (String) request.getOrDefault("brand", "");

            String model =
                    (String) request.getOrDefault("model", "");

            Object symptomsObject = request.get("symptoms");

            if (!(symptomsObject instanceof List<?>)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("detail",
                                "Symptoms must be provided as a list."));
            }

            List<String> symptoms = ((List<?>) symptomsObject)
                    .stream()
                    .filter(String.class::isInstance)
                    .map(String.class::cast)
                    .toList();

            Map<String, Object> result = rankingService.rank(
                    equipmentType, brand, model, symptoms);

            return ResponseEntity.ok(result);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("detail", e.getMessage()));

        } catch (Exception e) {
            e.printStackTrace();

            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("detail",
                            "Unable to rank diagnostic causes."));
        }
    }
}
