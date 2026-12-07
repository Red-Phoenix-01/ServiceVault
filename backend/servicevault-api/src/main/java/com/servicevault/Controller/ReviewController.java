
package com.servicevault.controller;

import com.servicevault.service.ReviewService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public Map<String, Object> getReviews() {
        return reviewService.getPendingReviews();
    }

    @PostMapping("/{solution_id}")
    public ResponseEntity<?> reviewSolution(
            @PathVariable("solution_id") String solutionId,
            @RequestBody Map<String, String> payload) {

        try {
            return ResponseEntity.ok(
                    reviewService.reviewSolution(
                            solutionId, payload));
        } catch (IllegalArgumentException e) {

            HttpStatus status = e.getMessage().equals("Solution not found")
                    ? HttpStatus.NOT_FOUND
                    : HttpStatus.BAD_REQUEST;

            return ResponseEntity.status(status)
                    .body(Map.of("detail", e.getMessage()));
        }
    }
}
