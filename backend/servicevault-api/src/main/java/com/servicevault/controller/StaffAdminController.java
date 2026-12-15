package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.StaffAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class StaffAdminController {

    private final StaffAdminService staffAdminService;
    private final CurrentUserService currentUserService;

    public StaffAdminController(
            StaffAdminService staffAdminService,
            CurrentUserService currentUserService) {
        this.staffAdminService = staffAdminService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/users")
    public ResponseEntity<?> listUsers() {
        return ResponseEntity.ok(Map.of("items", staffAdminService.listUsers()));
    }

    @GetMapping("/technicians")
    public ResponseEntity<?> listTechnicians() {
        return ResponseEntity.ok(Map.of("items", staffAdminService.listTechnicians()));
    }

    @GetMapping("/invitations")
    public ResponseEntity<?> listInvitations() {
        return ResponseEntity.ok(Map.of("items", staffAdminService.listInvitations()));
    }

    @PostMapping("/invitations")
    public ResponseEntity<?> createInvitation(
            Authentication authentication,
            @RequestBody Map<String, String> payload) {
        User manager = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(staffAdminService.createInvitation(manager, payload));
    }

    @PostMapping("/invitations/{id}/revoke")
    public ResponseEntity<?> revokeInvitation(@PathVariable String id) {
        return ResponseEntity.ok(staffAdminService.revokeInvitation(id));
    }

    @PatchMapping("/users/{id}/role")
    public ResponseEntity<?> updateUserRole(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> payload) {
        User manager = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(
                staffAdminService.updateUserRoleOrStatus(manager, id, payload)
        );
    }
}
