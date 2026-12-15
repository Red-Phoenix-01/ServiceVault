package com.servicevault.controller;

import com.servicevault.service.DiagnosisService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/diagnosis")
public class DiagnosisController {

    private final DiagnosisService diagnosisService;

    public DiagnosisController(DiagnosisService diagnosisService) {
        this.diagnosisService = diagnosisService;
    }

    @GetMapping("/symptoms")
    public ResponseEntity<?> listSymptoms(
            @RequestParam(value = "category_id", required = false) String categoryId) {
        return ResponseEntity.ok(Map.of("items", diagnosisService.listSymptoms(categoryId)));
    }

    @PostMapping("/extract")
    public ResponseEntity<Map<String, Object>> extractSymptoms(
            @RequestBody Map<String, Object> request) {
        return ResponseEntity.ok(diagnosisService.extractSymptoms(request));
    }
}
