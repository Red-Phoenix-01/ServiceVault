package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.AiProviderService;
import com.servicevault.service.AssistantService;
import com.servicevault.service.CurrentUserService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/assistant")
public class AssistantController {

    private final AssistantService assistantService;
    private final AiProviderService aiProviderService;
    private final CurrentUserService currentUserService;

    public AssistantController(
            AssistantService assistantService,
            AiProviderService aiProviderService,
            CurrentUserService currentUserService) {
        this.assistantService = assistantService;
        this.aiProviderService = aiProviderService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/status")
    public ResponseEntity<?> status() {
        return ResponseEntity.ok(Map.of(
                "provider_mode", aiProviderService.getConfiguredMode(),
                "fallback_available", true
        ));
    }

    @GetMapping("/conversations")
    public ResponseEntity<?> listConversations(Authentication authentication) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(Map.of("items", assistantService.listConversations(user)));
    }

    @PostMapping("/conversations")
    public ResponseEntity<?> createConversation(
            Authentication authentication,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(assistantService.createConversation(user, payload));
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<?> getMessages(
            Authentication authentication,
            @PathVariable String id) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(assistantService.getMessages(user, id));
    }

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<?> sendMessage(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(assistantService.sendMessage(user, id, payload));
    }

    @PostMapping("/conversations/{id}/create-request")
    public ResponseEntity<?> createRequestFromConversation(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(assistantService.createServiceRequestFromConversation(
                        user, id, payload != null ? payload : Map.of()));
    }
}
