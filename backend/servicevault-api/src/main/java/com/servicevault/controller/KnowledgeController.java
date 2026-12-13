package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.KnowledgeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/knowledge")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;
    private final CurrentUserService currentUserService;

    public KnowledgeController(
            KnowledgeService knowledgeService,
            CurrentUserService currentUserService) {
        this.knowledgeService = knowledgeService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public Map<String, Object> getKnowledge(
            Authentication authentication,
            @RequestParam(name = "category_id", required = false) String categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String symptom,
            @RequestParam(name = "include_pending", defaultValue = "false") boolean includePending) {
        User user = currentUserService.requireUser(authentication);
        return knowledgeService.getKnowledge(user, categoryId, q, symptom, includePending);
    }

    @PostMapping("/articles")
    public ResponseEntity<?> createArticle(
            Authentication authentication,
            @RequestBody Map<String, Object> payload) {
        User user = currentUserService.requireUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(knowledgeService.createArticle(user, payload));
    }

    @PostMapping("/articles/{id}/review")
    public ResponseEntity<?> reviewArticle(
            Authentication authentication,
            @PathVariable String id,
            @RequestBody Map<String, Object> payload) {
        User reviewer = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(knowledgeService.reviewArticle(reviewer, id, payload));
    }
}
