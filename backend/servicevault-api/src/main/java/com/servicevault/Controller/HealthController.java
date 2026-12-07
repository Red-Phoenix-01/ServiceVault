
package com.servicevault.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    @GetMapping("/")
    public Map<String, String> health() {
        return Map.of(
            "message", "ServiceVault diagnostic intelligence API",
            "status", "running"
        );
    }
}
