package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.Equipment;
import com.servicevault.entity.EquipmentCategory;
import com.servicevault.entity.ServiceCase;
import com.servicevault.entity.User;
import com.servicevault.repository.EquipmentCategoryRepository;
import com.servicevault.repository.EquipmentRepository;
import com.servicevault.repository.ServiceCaseRepository;
import com.servicevault.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final ServiceCaseRepository caseRepository;

    public EquipmentService(
            EquipmentRepository equipmentRepository,
            EquipmentCategoryRepository categoryRepository,
            UserRepository userRepository,
            ServiceCaseRepository caseRepository) {
        this.equipmentRepository = equipmentRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.caseRepository = caseRepository;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listEquipment(User currentUser) {
        List<Equipment> items = currentUser.getRole() == User.Role.CUSTOMER
                ? equipmentRepository.findByOwnerIdOrderByCreatedAtDesc(currentUser.getId())
                : equipmentRepository.findAllByOrderByCreatedAtDesc();

        return items.stream().map(this::mapEquipment).toList();
    }

    @Transactional
    public Map<String, Object> registerEquipment(User currentUser, Map<String, Object> payload) {
        String categoryId = requiredText(payload, "category_id");
        String equipmentType = requiredText(payload, "equipment_type");
        String brand = requiredText(payload, "brand");

        EquipmentCategory category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new IllegalArgumentException("Equipment category not found: " + categoryId));

        User owner = currentUser;
        if (currentUser.getRole() == User.Role.MANAGER && payload.get("owner_id") instanceof String ownerId && !ownerId.isBlank()) {
            owner = userRepository.findById(ownerId.trim())
                    .orElseThrow(() -> new IllegalArgumentException("Specified equipment owner not found."));
        }

        Equipment eq = new Equipment();
        eq.setOwner(owner);
        eq.setCategory(category);
        eq.setEquipmentType(equipmentType);
        eq.setBrand(brand);
        eq.setModel(optionalText(payload, "model"));
        eq.setSerialNumber(optionalText(payload, "serial_number"));
        eq.setPurchaseDate(optionalText(payload, "purchase_date"));
        eq.setInstallationDate(optionalText(payload, "installation_date"));
        eq.setWarrantyInfo(optionalText(payload, "warranty_info"));
        eq.setLocation(optionalText(payload, "location"));
        eq.setDescription(optionalText(payload, "description"));
        eq.setMetadataJson(optionalText(payload, "metadata_json"));

        String qrIdentity;
        do {
            qrIdentity = QrIdentityGenerator.generate();
        } while (equipmentRepository.existsByQrIdentity(qrIdentity));
        eq.setQrIdentity(qrIdentity);

        Equipment saved = equipmentRepository.save(eq);
        return Map.of(
                "equipment", mapEquipment(saved),
                "message", "Equipment registered successfully."
        );
    }

    @Transactional(readOnly = true)
    public Equipment requireAuthorizedEquipment(User currentUser, String equipmentId) {
        Equipment eq = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment not found."));

        if (currentUser.getRole() == User.Role.CUSTOMER
                && !eq.getOwner().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You do not have permission to access this equipment.");
        }
        return eq;
    }

    @Transactional
    public Map<String, Object> updateEquipment(User currentUser, String id, Map<String, Object> payload) {
        Equipment eq = requireAuthorizedEquipment(currentUser, id);

        if (currentUser.getRole() != User.Role.MANAGER
                && !eq.getOwner().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the equipment owner or a manager can update equipment details.");
        }

        if (payload.get("category_id") instanceof String cid && !cid.isBlank()) {
            EquipmentCategory category = categoryRepository.findById(cid.trim())
                    .orElseThrow(() -> new IllegalArgumentException("Invalid equipment category."));
            eq.setCategory(category);
        }
        if (payload.get("equipment_type") instanceof String et && !et.isBlank()) eq.setEquipmentType(et.trim());
        if (payload.get("brand") instanceof String b && !b.isBlank()) eq.setBrand(b.trim());
        if (payload.containsKey("model")) eq.setModel(optionalText(payload, "model"));
        if (payload.containsKey("serial_number")) eq.setSerialNumber(optionalText(payload, "serial_number"));
        if (payload.containsKey("purchase_date")) eq.setPurchaseDate(optionalText(payload, "purchase_date"));
        if (payload.containsKey("installation_date")) eq.setInstallationDate(optionalText(payload, "installation_date"));
        if (payload.containsKey("warranty_info")) eq.setWarrantyInfo(optionalText(payload, "warranty_info"));
        if (payload.containsKey("location")) eq.setLocation(optionalText(payload, "location"));
        if (payload.containsKey("description")) eq.setDescription(optionalText(payload, "description"));
        if (payload.containsKey("metadata_json")) eq.setMetadataJson(optionalText(payload, "metadata_json"));

        Equipment saved = equipmentRepository.save(eq);
        return Map.of("equipment", mapEquipment(saved), "message", "Equipment updated.");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getEquipmentHistory(User currentUser, String id) {
        Equipment eq = requireAuthorizedEquipment(currentUser, id);
        List<ServiceCase> cases = caseRepository.findByEquipmentIdOrderByCreatedAtDesc(eq.getId());

        List<Map<String, Object>> history = cases.stream().map(c -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", c.getId());
            item.put("case_number", c.getCaseNumber());
            item.put("status", c.getStatus());
            item.put("priority", c.getPriority());
            item.put("problem_description", c.getProblemDescription());
            item.put("actual_diagnosis", c.getActualDiagnosis());
            item.put("repair_performed", c.getRepairPerformed());
            item.put("outcome", c.getOutcome());
            item.put("successful", c.isSuccessful());
            item.put("technician_name", c.getTechnician() != null ? c.getTechnician().getName() : null);
            item.put("created_at", c.getCreatedAt() != null
                    ? c.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
            item.put("resolved_at", c.getResolvedAt() != null
                    ? c.getResolvedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
            return item;
        }).toList();

        return Map.of(
                "equipment", mapEquipment(eq),
                "cases", history
        );
    }

    public Map<String, Object> mapEquipment(Equipment eq) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", eq.getId());
        item.put("owner_id", eq.getOwner().getId());
        item.put("owner_name", eq.getOwner().getName());
        item.put("category_id", eq.getCategory().getId());
        item.put("category_name", eq.getCategory().getName());
        item.put("diagnostic_coverage", eq.getCategory().getDiagnosticCoverage());
        item.put("equipment_type", eq.getEquipmentType());
        item.put("brand", eq.getBrand());
        item.put("model", eq.getModel());
        item.put("serial_number", eq.getSerialNumber());
        item.put("purchase_date", eq.getPurchaseDate());
        item.put("installation_date", eq.getInstallationDate());
        item.put("warranty_info", eq.getWarrantyInfo());
        item.put("location", eq.getLocation());
        item.put("description", eq.getDescription());
        item.put("metadata_json", eq.getMetadataJson());
        item.put("service_count", caseRepository.findByEquipmentIdOrderByCreatedAtDesc(eq.getId()).size());
        item.put("created_at", eq.getCreatedAt() != null
                ? eq.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
        return item;
    }

    private String requiredText(Map<String, Object> payload, String key) {
        Object val = payload.get(key);
        if (!(val instanceof String text) || text.isBlank()) {
            throw new IllegalArgumentException(key + " is required.");
        }
        return text.trim();
    }

    private String optionalText(Map<String, Object> payload, String key) {
        Object val = payload.get(key);
        return val instanceof String text && !text.isBlank() ? text.trim() : null;
    }
}
