package com.servicevault.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final DataSource dataSource;
    private final String aiProvider;
    private final String geminiKey;
    private final String openRouterKey;

    public HealthController(
            DataSource dataSource,
            @Value("${servicevault.ai.provider:auto}") String aiProvider,
            @Value("${servicevault.ai.gemini-api-key:}") String geminiKey,
            @Value("${servicevault.ai.openrouter-api-key:}") String openRouterKey) {
        this.dataSource = dataSource;
        this.aiProvider = aiProvider;
        this.geminiKey = geminiKey;
        this.openRouterKey = openRouterKey;
    }

    @GetMapping("/")
    public Map<String, Object> root() {
        return health();
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        boolean dbUp = false;
        try (Connection conn = dataSource.getConnection()) {
            dbUp = conn.isValid(2);
        } catch (Exception ignored) {
        }

        String activeAi = "fallback";
        if (!"disabled".equalsIgnoreCase(aiProvider)) {
            if (("gemini".equalsIgnoreCase(aiProvider) || "auto".equalsIgnoreCase(aiProvider))
                    && geminiKey != null && !geminiKey.isBlank()) {
                activeAi = "gemini";
            } else if (("openrouter".equalsIgnoreCase(aiProvider) || "auto".equalsIgnoreCase(aiProvider))
                    && openRouterKey != null && !openRouterKey.isBlank()) {
                activeAi = "openrouter";
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "ServiceVault multi-service equipment platform API");
        result.put("status", dbUp ? "UP" : "DEGRADED");
        result.put("database", dbUp ? "connected" : "unavailable");
        result.put("ai_mode", activeAi);
        return result;
    }
}
