package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.EquipmentPassportService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/equipment-passport")
public class EquipmentPassportController {

    private final EquipmentPassportService passportService;
    private final CurrentUserService currentUserService;

    public EquipmentPassportController(
            EquipmentPassportService passportService,
            CurrentUserService currentUserService) {
        this.passportService = passportService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<?> list(
            Authentication authentication,
            @RequestParam(required = false) String q,
            @RequestParam(name = "category_id", required = false) String categoryId) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(Map.of("items", passportService.listPassports(user, q, categoryId)));
    }

    @GetMapping("/lookup")
    public ResponseEntity<?> lookupByQuery(
            Authentication authentication,
            @RequestParam String qr) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(passportService.getPassportByQr(user, qr));
    }

    @GetMapping("/lookup/{qrIdentity}")
    public ResponseEntity<?> lookupByPath(
            Authentication authentication,
            @PathVariable String qrIdentity) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(passportService.getPassportByQr(user, qrIdentity));
    }

    @GetMapping("/equipment/{equipmentId}")
    public ResponseEntity<?> byEquipmentId(
            Authentication authentication,
            @PathVariable String equipmentId) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(passportService.getPassportByEquipmentId(user, equipmentId));
    }

    @PostMapping("/equipment/{equipmentId}/cases")
    public ResponseEntity<?> createServiceCase(
            Authentication authentication,
            @PathVariable String equipmentId,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(passportService.createServiceCaseFromPassport(user, equipmentId, payload));
    }
}
