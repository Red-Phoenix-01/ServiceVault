package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.AuthService;
import com.servicevault.service.CurrentUserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final CurrentUserService currentUserService;

    public AuthController(
            AuthService authService,
            CurrentUserService currentUserService) {
        this.authService = authService;
        this.currentUserService = currentUserService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> request) {
        String name = request.get("name");
        String email = request.get("email");
        String password = request.get("password");
        String phone = request.get("phone");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.registerCustomer(name, email, password, phone));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> request) {
        try {
            String email = request.get("email");
            String password = request.get("password");
            return ResponseEntity.ok(authService.login(email, password));
        } catch (AuthService.InvalidCredentialsException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("detail", "Invalid email or password."));
        }
    }

    @PostMapping("/accept-invite")
    public ResponseEntity<?> acceptInvite(@RequestBody Map<String, String> request) {
        String inviteCode = request.get("invite_code");
        String name = request.get("name");
        String password = request.get("password");
        String phone = request.get("phone");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.acceptInvite(inviteCode, name, password, phone));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        String sessionId = extractSessionId(request);
        authService.logout(sessionId);
        return ResponseEntity.ok(Map.of("message", "Session revoked."));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(
            Authentication authentication,
            HttpServletRequest request) {
        User user = currentUserService.requireUser(authentication);
        String sessionId = extractSessionId(request);
        return ResponseEntity.ok(authService.getSessionUser(user, sessionId));
    }

    @PatchMapping("/me")
    public ResponseEntity<?> updateMe(
            Authentication authentication,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(authService.updateProfile(user, payload));
    }

    private String extractSessionId(HttpServletRequest request) {
        Object attr = request.getAttribute("servicevault.sessionId");
        if (attr instanceof String s && !s.isBlank()) {
            return s;
        }
        String auth = request.getHeader("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) {
            return auth.substring(7).trim();
        }
        return null;
    }
}
