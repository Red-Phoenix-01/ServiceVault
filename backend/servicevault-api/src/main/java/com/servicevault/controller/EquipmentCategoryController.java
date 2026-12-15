package com.servicevault.controller;

import com.servicevault.service.EquipmentCategoryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/categories")
public class EquipmentCategoryController {

    private final EquipmentCategoryService categoryService;

    public EquipmentCategoryController(EquipmentCategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    public ResponseEntity<?> listCategories() {
        return ResponseEntity.ok(Map.of("items", categoryService.listActiveCategories()));
    }

    @PostMapping
    public ResponseEntity<?> saveCategory(
            Authentication authentication,
            @RequestBody Map<String, Object> payload) {
        boolean isManager = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_MANAGER".equals(a.getAuthority()));
        if (!isManager) {
            throw new AccessDeniedException("Only managers can configure equipment categories.");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("category", categoryService.createOrUpdateCategory(payload)));
    }
}
