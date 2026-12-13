package com.servicevault.service;

import com.servicevault.entity.EquipmentCategory;
import com.servicevault.repository.CauseRepository;
import com.servicevault.repository.EquipmentCategoryRepository;
import com.servicevault.repository.SymptomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

@Service
public class EquipmentCategoryService {

    private final EquipmentCategoryRepository categoryRepository;
    private final SymptomRepository symptomRepository;
    private final CauseRepository causeRepository;
    private final ObjectMapper objectMapper;

    public EquipmentCategoryService(
            EquipmentCategoryRepository categoryRepository,
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            ObjectMapper objectMapper) {
        this.categoryRepository = categoryRepository;
        this.symptomRepository = symptomRepository;
        this.causeRepository = causeRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listActiveCategories() {
        return categoryRepository.findByActiveTrueOrderByDisplayOrderAsc()
                .stream()
                .map(this::mapCategory)
                .toList();
    }

    @Transactional
    public Map<String, Object> createOrUpdateCategory(Map<String, Object> payload) {
        String id = stringField(payload, "id");
        String name = stringField(payload, "name");
        if (id == null || id.isBlank() || name == null || name.isBlank()) {
            throw new IllegalArgumentException("Category id and name are required.");
        }
        String cleanId = id.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_\\-]", "_");

        EquipmentCategory category = categoryRepository.findById(cleanId).orElseGet(EquipmentCategory::new);
        category.setId(cleanId);
        category.setName(name.trim());
        category.setDescription(stringField(payload, "description"));
        category.setIcon(stringOrDefault(payload, "icon", "cog-outline"));
        category.setDiagnosticCoverage(stringOrDefault(payload, "diagnostic_coverage", "TRIAGE_ONLY"));
        category.setCoverageNote(stringOrDefault(payload, "coverage_note",
                "Structured problem intake with AI-assisted triage and technician escalation."));
        category.setActive(true);

        Object typesObj = payload.get("equipment_types");
        if (typesObj instanceof List<?> list) {
            try {
                category.setEquipmentTypesJson(objectMapper.writeValueAsString(list));
            } catch (JacksonException e) {
                category.setEquipmentTypesJson("[\"General Equipment\"]");
            }
        } else if (category.getEquipmentTypesJson() == null) {
            category.setEquipmentTypesJson("[\"General Equipment\"]");
        }

        return mapCategory(categoryRepository.save(category));
    }

    public Map<String, Object> mapCategory(EquipmentCategory cat) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", cat.getId());
        item.put("name", cat.getName());
        item.put("description", cat.getDescription());
        item.put("icon", cat.getIcon());
        item.put("diagnostic_coverage", cat.getDiagnosticCoverage());
        item.put("coverage_note", cat.getCoverageNote());
        item.put("display_order", cat.getDisplayOrder());
        item.put("symptom_count", symptomRepository.findByCategoryId(cat.getId()).size());
        item.put("cause_count", causeRepository.findByCategoryId(cat.getId()).size());

        List<String> types = Collections.emptyList();
        if (cat.getEquipmentTypesJson() != null && !cat.getEquipmentTypesJson().isBlank()) {
            try {
                types = objectMapper.readValue(cat.getEquipmentTypesJson(), List.class);
            } catch (JacksonException ignored) {
            }
        }
        item.put("equipment_types", types);
        return item;
    }

    private String stringField(Map<String, Object> map, String key) {
        Object val = map.get(key);
        return val instanceof String s ? s.trim() : null;
    }

    private String stringOrDefault(Map<String, Object> map, String key, String def) {
        String v = stringField(map, key);
        return (v != null && !v.isBlank()) ? v : def;
    }
}
