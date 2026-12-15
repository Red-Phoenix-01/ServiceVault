package com.servicevault.controller;

import com.servicevault.entity.User;
import com.servicevault.service.CurrentUserService;
import com.servicevault.service.ReviewService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;
    private final CurrentUserService currentUserService;

    public ReviewController(
            ReviewService reviewService,
            CurrentUserService currentUserService) {
        this.reviewService = reviewService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public Map<String, Object> getReviews() {
        return reviewService.getPendingReviews();
    }

    @PostMapping("/{solution_id}")
    public ResponseEntity<?> reviewSolution(
            Authentication authentication,
            @PathVariable("solution_id") String solutionId,
            @RequestBody Map<String, String> payload) {
        User reviewer = currentUserService.requireUser(authentication);
        return ResponseEntity.ok(reviewService.reviewSolution(reviewer, solutionId, payload));
    }
}
