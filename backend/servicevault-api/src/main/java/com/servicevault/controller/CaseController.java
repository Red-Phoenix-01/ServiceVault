package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CaseService;
import com.servicevault.service.CurrentUserService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/cases")
public class CaseController {

    private final CaseService caseService;
    private final CurrentUserService currentUserService;

    public CaseController(CaseService caseService, CurrentUserService currentUserService) {
        this.caseService = caseService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<?> list(
            Authentication authentication,
            @RequestParam(required = false) String status,
            @RequestParam(name = "category_id", required = false) String categoryId,
            @RequestParam(required = false) String priority,
            @RequestParam(name = "equipment_id", required = false) String equipmentId) {
        User user = currentUserService.requireUser(authentication);
        List<Map<String, Object>> items = caseService.listCases(user, status, categoryId, priority, equipmentId);
        return ResponseEntity.ok(Map.of("items", items, "count", items.size()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> detail(
            Authentication authentication,
            @PathVariable String id) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.getCaseDetail(user, id));
    }

    @PostMapping("/request")
    public ResponseEntity<?> createRequest(
            Authentication authentication,
            @RequestBody Map<String, Object> request) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(caseService.createServiceRequest(user, request));
    }

    @PostMapping
    public ResponseEntity<?> createCase(
            @RequestBody Map<String, Object> request,
            Authentication authentication) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.createCase(request, user.getEmail()));
    }

    @PostMapping("/{id}/assign")
    public ResponseEntity<?> assign(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User manager = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.assignCase(manager, id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.updateCaseStatus(user, id, request));
    }

    @PostMapping("/{id}/findings")
    public ResponseEntity<?> addFinding(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(caseService.addFinding(user, id, request));
    }

    @PostMapping("/{id}/repairs")
    public ResponseEntity<?> addRepair(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(caseService.addRepairAction(user, id, request));
    }

    @PostMapping("/{id}/resolve")
    public ResponseEntity<?> resolve(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.resolveCase(user, id, request));
    }

    @PostMapping("/{id}/review")
    public ResponseEntity<?> review(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> request) {
        User reviewer = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(caseService.reviewCase(reviewer, id, request));
    }
}
