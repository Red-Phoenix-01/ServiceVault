package com.servicevault.controller;

import com.servicevault.entity.Equipment;
import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.EquipmentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/equipment")
public class EquipmentController {

    private final EquipmentService equipmentService;
    private final CurrentUserService currentUserService;

    public EquipmentController(
            EquipmentService equipmentService,
            CurrentUserService currentUserService) {
        this.equipmentService = equipmentService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(Map.of("items", equipmentService.listEquipment(user)));
    }

    @PostMapping
    public ResponseEntity<?> create(
            Authentication authentication,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(equipmentService.registerEquipment(user, payload));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> detail(
            Authentication authentication,
            @PathVariable String id) {
        User user = currentUserService.requireUser(authentication);
        Equipment eq = equipmentService.requireAuthorizedEquipment(user, id);
        return ResponseEntity.ok(Map.of("equipment", equipmentService.mapEquipment(eq)));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> update(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(equipmentService.updateEquipment(user, id, payload));
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<?> history(
            Authentication authentication,
            @PathVariable String id) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(equipmentService.getEquipmentHistory(user, id));
    }
}
