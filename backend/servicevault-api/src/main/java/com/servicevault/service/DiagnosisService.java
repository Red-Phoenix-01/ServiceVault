package com.servicevault.service;

import com.servicevault.entity.EquipmentCategory;
import com.servicevault.entity.Symptom;
import com.servicevault.repository.EquipmentCategoryRepository;
import com.servicevault.repository.SymptomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

@Service
public class DiagnosisService {

    private final SymptomRepository symptomRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final AiProviderService aiProviderService;
    private final ObjectMapper objectMapper;

    public DiagnosisService(
            SymptomRepository symptomRepository,
            EquipmentCategoryRepository categoryRepository,
            AiProviderService aiProviderService,
            ObjectMapper objectMapper) {
        this.symptomRepository = symptomRepository;
        this.categoryRepository = categoryRepository;
        this.aiProviderService = aiProviderService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listSymptoms(String categoryId) {
        String cat = resolveCategoryId(categoryId, null);
        return symptomRepository.findByCategoryId(cat).stream()
                .map(s -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", s.getId());
                    m.put("label", s.getLabel());
                    m.put("category_id", s.getCategoryId());
                    m.put("description", s.getDescription());
                    return m;
                }).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> extractSymptoms(Map<String, Object> request) {
        Object descriptionValue = request.get("description");
        if (!(descriptionValue instanceof String description) || description.trim().length() < 8) {
            throw new IllegalArgumentException("Description must contain at least 8 characters");
        }

        String requestedCategory = request.get("category_id") instanceof String c ? c : null;
        String equipmentType = request.get("equipment_type") instanceof String et ? et : "";
        String categoryId = resolveCategoryId(requestedCategory, equipmentType);

        EquipmentCategory category = categoryRepository.findById(categoryId).orElse(null);
        List<Symptom> categorySymptoms = symptomRepository.findByCategoryId(categoryId);

        List<Map<String, Object>> extracted = new ArrayList<>();
        String source = "fallback";

        if (!categorySymptoms.isEmpty()) {
            Optional<AiExtraction> llmResult = tryExtractWithAi(description, categoryId, categorySymptoms);
            if (llmResult.isPresent() && !llmResult.get().symptomIds().isEmpty()) {
                Map<String, Symptom> byId = new HashMap<>();
                for (Symptom s : categorySymptoms) byId.put(s.getId(), s);
                for (String id : llmResult.get().symptomIds()) {
                    Symptom s = byId.get(id);
                    if (s != null) {
                        extracted.add(mapSymptom(s));
                    }
                }
                if (!extracted.isEmpty()) {
                    source = llmResult.get().providerMode();
                }
            }
        }

        if (extracted.isEmpty()) {
            extracted = extractDeterministic(description, categoryId, categorySymptoms);
            source = "fallback";
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("symptoms", extracted);
        response.put("category_id", categoryId);
        response.put("diagnostic_coverage", category != null ? category.getDiagnosticCoverage() : "TRIAGE_ONLY");
        response.put("source", source);
        response.put("note", "Symptoms are observations, not a final diagnosis.");
        return response;
    }

    private record AiExtraction(List<String> symptomIds, String providerMode) {}

    private Optional<AiExtraction> tryExtractWithAi(
            String description,
            String categoryId,
            List<Symptom> categorySymptoms) {

        StringBuilder canonical = new StringBuilder();
        for (Symptom s : categorySymptoms) {
            canonical.append(s.getId()).append(": ").append(s.getLabel()).append("\n");
        }

        String systemPrompt = "You extract conservative equipment observations for a field-service diagnostic tool. "
                + "Never diagnose or suggest repairs. Only return canonical symptom IDs clearly supported by the text.";

        String userPrompt = "Category: " + categoryId + "\n"
                + "Return JSON only in this exact format: {\"symptoms\":[\"canonical_id\"]}\n"
                + "Use ONLY canonical IDs from this list:\n" + canonical
                + "\nObservation note:\n" + description;

        Optional<AiProviderService.AiResult> aiResult = aiProviderService.generate(systemPrompt, userPrompt, true);
        if (aiResult.isEmpty()) {
            return Optional.empty();
        }
        try {
            JsonNode root = objectMapper.readTree(aiResult.get().content());
            JsonNode arr = root.path("symptoms");
            if (!arr.isArray()) return Optional.empty();
            Set<String> allowed = new HashSet<>();
            for (Symptom s : categorySymptoms) allowed.add(s.getId());
            List<String> ids = new ArrayList<>();
            for (JsonNode n : arr) {
                String val = n.asText("");
                if (allowed.contains(val) && !ids.contains(val)) {
                    ids.add(val);
                }
            }
            return Optional.of(new AiExtraction(ids, aiResult.get().providerMode()));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public List<Map<String, Object>> extractDeterministic(
            String description,
            String categoryId,
            List<Symptom> categorySymptoms) {

        String normalized = description.toLowerCase(Locale.ROOT);
        List<Map<String, Object>> matched = new ArrayList<>();
        Set<String> seen = new HashSet<>();

        for (Symptom symptom : categorySymptoms) {
            List<String> keywords = parseKeywords(symptom.getKeywordsJson());
            boolean hit = keywords.stream().anyMatch(normalized::contains);
            if (hit && seen.add(symptom.getId())) {
                matched.add(mapSymptom(symptom));
            }
        }

        if ("hvac".equals(categoryId)) {
            if (normalized.contains("compressor") && seen.add("compressor-stops")) {
                categorySymptoms.stream()
                        .filter(s -> "compressor-stops".equals(s.getId()))
                        .findFirst()
                        .ifPresent(s -> matched.add(mapSymptom(s)));
            }
            if (normalized.contains("outdoor") && normalized.contains("hot") && seen.add("outdoor-overheating")) {
                categorySymptoms.stream()
                        .filter(s -> "outdoor-overheating".equals(s.getId()))
                        .findFirst()
                        .ifPresent(s -> matched.add(mapSymptom(s)));
            }
            if (matched.isEmpty()) {
                categorySymptoms.stream()
                        .filter(s -> "reduced-cooling".equals(s.getId()))
                        .findFirst()
                        .ifPresent(s -> matched.add(mapSymptom(s)));
            }
        } else if (matched.isEmpty()) {
            // For non-HVAC categories without keyword hits, create a structured custom observation rather than forcing an AC symptom
            Map<String, Object> custom = new LinkedHashMap<>();
            custom.put("id", "manual-intake-" + Math.abs(normalized.hashCode() % 10000));
            custom.put("label", description.trim().length() > 80
                    ? description.trim().substring(0, 77) + "..."
                    : description.trim());
            custom.put("custom", true);
            matched.add(custom);
        }

        return matched;
    }

    public String resolveCategoryId(String requestedCategoryId, String equipmentType) {
        if (requestedCategoryId != null && !requestedCategoryId.isBlank()) {
            String clean = requestedCategoryId.trim().toLowerCase(Locale.ROOT);
            if (categoryRepository.existsById(clean)) {
                return clean;
            }
        }
        if (equipmentType != null) {
            String et = equipmentType.toLowerCase(Locale.ROOT);
            if (et.contains("ac") || et.contains("hvac") || et.contains("heat pump") || et.contains("cooling")) return "hvac";
            if (et.contains("fridge") || et.contains("refrigerat") || et.contains("freezer") || et.contains("chiller")) return "refrigeration";
            if (et.contains("wash") || et.contains("laundry")) return "washing_machine";
            if (et.contains("purifier") || et.contains("ro ") || et.contains("filtration")) return "water_purifier";
            if (et.contains("dishwasher") || et.contains("microwave") || et.contains("water heater") || et.contains("oven") || et.contains("appliance")) return "home_appliances";
            if (et.contains("motor") || et.contains("wiring") || et.contains("panel") || et.contains("transformer") || et.contains("inverter") || et.contains("ups") || et.contains("electrical")) return "electrical";
            if (et.contains("pump") || et.contains("compressor") || et.contains("generator") || et.contains("hydraulic") || et.contains("pneumatic") || et.contains("industrial") || et.contains("machinery")) return "industrial";
            if (et.contains("desktop") || et.contains("laptop") || et.contains("printer") || et.contains("router") || et.contains("switch") || et.contains("network") || et.contains("electronic")) return "it_electronics";
        }
        return "hvac";
    }

    private List<String> parseKeywords(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            List<?> raw = objectMapper.readValue(json, List.class);
            return raw.stream().filter(String.class::isInstance).map(String.class::cast).toList();
        } catch (JacksonException e) {
            return Collections.emptyList();
        }
    }

    private Map<String, Object> mapSymptom(Symptom s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("label", s.getLabel());
        m.put("category_id", s.getCategoryId());
        return m;
    }
}
