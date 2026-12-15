package com.servicevault.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

@Service
public class AiProviderService {

    private static final Logger log = LoggerFactory.getLogger(AiProviderService.class);

    private final String provider;
    private final String geminiApiKey;
    private final String geminiModel;
    private final String openRouterApiKey;
    private final String openRouterModel;
    private final int timeoutMs;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public AiProviderService(
            @Value("${servicevault.ai.provider:auto}") String provider,
            @Value("${servicevault.ai.gemini-api-key:}") String geminiApiKey,
            @Value("${servicevault.ai.gemini-model:gemini-2.0-flash}") String geminiModel,
            @Value("${servicevault.ai.openrouter-api-key:}") String openRouterApiKey,
            @Value("${servicevault.ai.openrouter-model:google/gemini-2.0-flash-001}") String openRouterModel,
            @Value("${servicevault.ai.timeout-ms:12000}") int timeoutMs,
            ObjectMapper objectMapper) {
        this.provider = provider != null ? provider.trim().toLowerCase(Locale.ROOT) : "auto";
        this.geminiApiKey = geminiApiKey != null ? geminiApiKey.trim() : "";
        this.geminiModel = geminiModel != null && !geminiModel.isBlank() ? geminiModel.trim() : "gemini-2.0-flash";
        this.openRouterApiKey = openRouterApiKey != null ? openRouterApiKey.trim() : "";
        this.openRouterModel = openRouterModel != null && !openRouterModel.isBlank()
                ? openRouterModel.trim() : "google/gemini-2.0-flash-001";
        this.timeoutMs = Math.max(2000, timeoutMs);
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.min(this.timeoutMs, 5000)))
                .build();
    }

    public record AiResult(String content, String providerMode) {}

    public String getConfiguredMode() {
        if ("disabled".equals(provider)) return "rule_kb_fallback";
        if ("gemini".equals(provider) && !geminiApiKey.isBlank()) return "gemini";
        if ("openrouter".equals(provider) && !openRouterApiKey.isBlank()) return "openrouter";
        if (!geminiApiKey.isBlank()) return "gemini";
        if (!openRouterApiKey.isBlank()) return "openrouter";
        return "rule_kb_fallback";
    }

    public Optional<AiResult> generate(String systemInstruction, String userPrompt, boolean expectJson) {
        if ("disabled".equals(provider)) {
            return Optional.empty();
        }

        List<String> order = switch (provider) {
            case "gemini" -> List.of("gemini");
            case "openrouter" -> List.of("openrouter");
            default -> List.of("gemini", "openrouter");
        };

        for (String candidate : order) {
            if ("gemini".equals(candidate) && !geminiApiKey.isBlank()) {
                Optional<String> res = callGemini(systemInstruction, userPrompt, expectJson);
                if (res.isPresent()) {
                    return Optional.of(new AiResult(res.get(), "gemini"));
                }
            }
            if ("openrouter".equals(candidate) && !openRouterApiKey.isBlank()) {
                Optional<String> res = callOpenRouter(systemInstruction, userPrompt, expectJson);
                if (res.isPresent()) {
                    return Optional.of(new AiResult(res.get(), "openrouter"));
                }
            }
        }
        return Optional.empty();
    }

    private Optional<String> callGemini(String systemInstruction, String userPrompt, boolean expectJson) {
        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + geminiModel + ":generateContent?key=" + geminiApiKey;

            Map<String, Object> generationConfig = new LinkedHashMap<>();
            generationConfig.put("temperature", 0.2);
            if (expectJson) {
                generationConfig.put("responseMimeType", "application/json");
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("systemInstruction", Map.of(
                    "parts", List.of(Map.of("text", systemInstruction))
            ));
            body.put("contents", List.of(Map.of(
                    "role", "user",
                    "parts", List.of(Map.of("text", userPrompt))
            )));
            body.put("generationConfig", generationConfig);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode candidates = root.path("candidates");
                if (candidates.isArray() && !candidates.isEmpty()) {
                    String text = candidates.get(0).path("content").path("parts").get(0).path("text").asText("");
                    if (!text.isBlank()) {
                        return Optional.of(stripMarkdownFence(text));
                    }
                }
            } else {
                log.warn("Gemini request returned HTTP {}", response.statusCode());
            }
        } catch (Exception e) {
            log.warn("Gemini request failed, falling back: {}", e.getMessage());
        }
        return Optional.empty();
    }

    private Optional<String> callOpenRouter(String systemInstruction, String userPrompt, boolean expectJson) {
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", openRouterModel);
            body.put("temperature", 0.2);
            body.put("messages", List.of(
                    Map.of("role", "system", "content", systemInstruction),
                    Map.of("role", "user", "content", userPrompt)
            ));
            if (expectJson) {
                body.put("response_format", Map.of("type", "json_object"));
            }

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://openrouter.ai/api/v1/chat/completions"))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + openRouterApiKey)
                    .header("HTTP-Referer", "https://servicevault.local")
                    .header("X-Title", "ServiceVault")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(response.body());
                String text = root.path("choices").path(0).path("message").path("content").asText("");
                if (!text.isBlank()) {
                    return Optional.of(stripMarkdownFence(text));
                }
            } else {
                log.warn("OpenRouter request returned HTTP {}", response.statusCode());
            }
        } catch (Exception e) {
            log.warn("OpenRouter request failed, falling back: {}", e.getMessage());
        }
        return Optional.empty();
    }

    private String stripMarkdownFence(String raw) {
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            trimmed = trimmed.replaceAll("^```(?:json)?\\s*", "").replaceAll("\\s*```$", "");
        }
        return trimmed.trim();
    }
}
