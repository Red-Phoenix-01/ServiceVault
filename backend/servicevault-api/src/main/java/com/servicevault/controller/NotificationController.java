package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final CurrentUserService currentUserService;

    public NotificationController(
            NotificationService notificationService,
            CurrentUserService currentUserService) {
        this.notificationService = notificationService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(notificationService.listForUser(user));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<?> markRead(
            Authentication authentication,
            @PathVariable String id) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(notificationService.markRead(user, id));
    }

    @PostMapping("/read-all")
    public ResponseEntity<?> markAllRead(Authentication authentication) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(notificationService.markAllRead(user));
    }
}
