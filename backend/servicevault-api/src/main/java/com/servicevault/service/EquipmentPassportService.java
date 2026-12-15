package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.CaseFinding;
import com.servicevault.entity.CaseHistory;
import com.servicevault.entity.Equipment;
import com.servicevault.entity.RepairAction;
import com.servicevault.entity.ServiceCase;
import com.servicevault.entity.User;
import com.servicevault.repository.CaseFindingRepository;
import com.servicevault.repository.CaseHistoryRepository;
import com.servicevault.repository.EquipmentRepository;
import com.servicevault.repository.RepairActionRepository;
import com.servicevault.repository.ServiceCaseRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Staff-only service providing Equipment Passport lookup, QR resolution,
 * sanitized service history aggregation, and equipment-bound case creation.
 */
@Service
public class EquipmentPassportService {

    private static final Set<String> CLOSED_STATUSES = Set.of("RESOLVED", "CLOSED");

    private final EquipmentRepository equipmentRepository;
    private final ServiceCaseRepository caseRepository;
    private final CaseFindingRepository findingRepository;
    private final RepairActionRepository repairActionRepository;
    private final CaseHistoryRepository historyRepository;
    private final CaseService caseService;

    public EquipmentPassportService(
            EquipmentRepository equipmentRepository,
            ServiceCaseRepository caseRepository,
            CaseFindingRepository findingRepository,
            RepairActionRepository repairActionRepository,
            CaseHistoryRepository historyRepository,
            CaseService caseService) {
        this.equipmentRepository = equipmentRepository;
        this.caseRepository = caseRepository;
        this.findingRepository = findingRepository;
        this.repairActionRepository = repairActionRepository;
        this.historyRepository = historyRepository;
        this.caseService = caseService;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listPassports(User currentUser, String search, String categoryId) {
        requireStaff(currentUser);
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        String cat = categoryId != null ? categoryId.trim() : "";

        return equipmentRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(eq -> cat.isEmpty() || cat.equalsIgnoreCase(eq.getCategory().getId()))
                .filter(eq -> q.isEmpty() || matchesSearch(eq, q))
                .map(this::mapPassportSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPassportByQr(User currentUser, String rawQr) {
        requireStaff(currentUser);
        String qrIdentity = QrIdentityGenerator.normalizeQrInput(rawQr);
        if (qrIdentity == null) {
            throw new IllegalArgumentException("Invalid Equipment Passport QR code format.");
        }

        Equipment equipment = equipmentRepository.findByQrIdentity(qrIdentity)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment Passport not found for this QR code."));

        return Map.of("passport", buildPassport(equipment));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPassportByEquipmentId(User currentUser, String equipmentId) {
        requireStaff(currentUser);
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment not found."));
        return Map.of("passport", buildPassport(equipment));
    }

    @Transactional
    public Map<String, Object> createServiceCaseFromPassport(
            User currentUser,
            String equipmentId,
            Map<String, Object> payload) {
        requireStaff(currentUser);
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment not found."));

        Map<String, Object> enrichedPayload = new LinkedHashMap<>();
        if (payload != null) {
            enrichedPayload.putAll(payload);
        }
        // Always bind to the existing equipment record so duplicate equipment cannot be created
        enrichedPayload.put("equipment_id", equipment.getId());

        Map<String, Object> result = caseService.createServiceRequest(currentUser, enrichedPayload);

        boolean assignToSelf = currentUser.getRole() == User.Role.TECHNICIAN
                || Boolean.TRUE.equals(enrichedPayload.get("assign_to_self"));

        if (assignToSelf && result.get("case") instanceof Map<?, ?> createdCaseMap) {
            Object caseIdObj = createdCaseMap.get("id");
            if (caseIdObj instanceof String caseId) {
                ServiceCase sc = caseRepository.findById(caseId).orElse(null);
                if (sc != null && sc.getTechnician() == null) {
                    String fromStatus = sc.getStatus();
                    sc.setTechnician(currentUser);
                    sc.setStatus("ASSIGNED");
                    ServiceCase saved = caseRepository.save(sc);

                    CaseHistory h = new CaseHistory();
                    h.setServiceCase(saved);
                    h.setActor(currentUser);
                    h.setActorName(currentUser.getName());
                    h.setEventType("ASSIGNED");
                    h.setFromStatus(fromStatus);
                    h.setToStatus("ASSIGNED");
                    h.setNote("Assigned to " + currentUser.getName() + " from Equipment Passport intake.");
                    historyRepository.save(h);

                    Map<String, Object> updated = new LinkedHashMap<>(result);
                    updated.put("case", caseService.mapCase(saved, true));
                    return updated;
                }
            }
        }
        return result;
    }

    private void requireStaff(User user) {
        if (user == null || user.getRole() == User.Role.CUSTOMER) {
            throw new AccessDeniedException("Equipment Passport is restricted to authorized service staff.");
        }
    }

    private Map<String, Object> mapPassportSummary(Equipment eq) {
        List<ServiceCase> cases = caseRepository.findByEquipmentIdOrderByCreatedAtDesc(eq.getId());
        long openCount = cases.stream().filter(c -> !isClosed(c.getStatus())).count();
        LocalDateTime lastService = resolveLastServiceAt(cases);

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", eq.getId());
        item.put("qr_identity", eq.getQrIdentity());
        item.put("name", buildEquipmentName(eq));
        item.put("category_id", eq.getCategory().getId());
        item.put("category_name", eq.getCategory().getName());
        item.put("manufacturer", eq.getBrand());
        item.put("brand", eq.getBrand());
        item.put("equipment_type", eq.getEquipmentType());
        item.put("model", eq.getModel());
        item.put("serial_number", eq.getSerialNumber());
        item.put("status", openCount > 0 ? "UNDER_SERVICE" : "OPERATIONAL");
        item.put("customer_name", eq.getOwner().getName());
        item.put("location", eq.getLocation());
        item.put("total_cases", cases.size());
        item.put("open_cases", openCount);
        item.put("last_service_at", formatTs(lastService));
        return item;
    }

    private Map<String, Object> buildPassport(Equipment eq) {
        List<ServiceCase> cases = caseRepository.findByEquipmentIdOrderByCreatedAtDesc(eq.getId());
        long openCount = cases.stream().filter(c -> !isClosed(c.getStatus())).count();
        long resolvedCount = cases.size() - openCount;
        LocalDateTime lastService = resolveLastServiceAt(cases);

        Map<String, Object> eqMap = new LinkedHashMap<>();
        eqMap.put("id", eq.getId());
        eqMap.put("qr_identity", eq.getQrIdentity());
        eqMap.put("name", buildEquipmentName(eq));
        eqMap.put("category_id", eq.getCategory().getId());
        eqMap.put("category_name", eq.getCategory().getName());
        eqMap.put("diagnostic_coverage", eq.getCategory().getDiagnosticCoverage());
        eqMap.put("manufacturer", eq.getBrand());
        eqMap.put("brand", eq.getBrand());
        eqMap.put("equipment_type", eq.getEquipmentType());
        eqMap.put("model", eq.getModel());
        eqMap.put("serial_number", eq.getSerialNumber());
        eqMap.put("status", openCount > 0 ? "UNDER_SERVICE" : "OPERATIONAL");
        eqMap.put("customer_id", eq.getOwner().getId());
        eqMap.put("customer_name", eq.getOwner().getName());
        eqMap.put("location", eq.getLocation());
        eqMap.put("purchase_date", eq.getPurchaseDate());
        eqMap.put("installation_date", eq.getInstallationDate());
        eqMap.put("warranty_info", eq.getWarrantyInfo());
        eqMap.put("description", eq.getDescription());
        eqMap.put("created_at", formatTs(eq.getCreatedAt()));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total_cases", cases.size());
        summary.put("open_cases", openCount);
        summary.put("resolved_cases", resolvedCount);
        summary.put("last_service_at", formatTs(lastService));

        List<Map<String, Object>> history = cases.stream()
                .map(this::mapSanitizedCaseHistory)
                .toList();

        Map<String, Object> passport = new LinkedHashMap<>();
        passport.put("qr_identity", eq.getQrIdentity());
        passport.put("equipment", eqMap);
        passport.put("summary", summary);
        passport.put("service_history", history);
        return passport;
    }

    private Map<String, Object> mapSanitizedCaseHistory(ServiceCase sc) {
        List<Map<String, Object>> findings = findingRepository
                .findByServiceCaseIdOrderByCreatedAtAsc(sc.getId())
                .stream()
                .map(this::mapFinding)
                .toList();

        List<Map<String, Object>> repairActions = repairActionRepository
                .findByServiceCaseIdOrderByCreatedAtAsc(sc.getId())
                .stream()
                .map(this::mapRepairAction)
                .toList();

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", sc.getId());
        item.put("case_number", sc.getCaseNumber());
        item.put("status", sc.getStatus());
        item.put("priority", sc.getPriority());
        item.put("problem_description", sc.getProblemDescription());
        item.put("actual_diagnosis", sc.getActualDiagnosis());
        item.put("repair_performed", sc.getRepairPerformed());
        item.put("parts_used", sc.getPartsUsed());
        item.put("outcome", sc.getOutcome());
        item.put("successful", sc.isSuccessful());
        item.put("resolution_minutes", sc.getResolutionMinutes());
        item.put("technician_id", sc.getTechnician() != null ? sc.getTechnician().getId() : null);
        item.put("technician_name", sc.getTechnician() != null ? sc.getTechnician().getName() : null);
        item.put("reviewed_by", sc.getReviewedBy() != null ? sc.getReviewedBy().getName() : null);
        item.put("created_at", formatTs(sc.getCreatedAt()));
        item.put("resolved_at", formatTs(sc.getResolvedAt()));
        item.put("findings", findings);
        item.put("repair_actions", repairActions);
        return item;
    }

    private Map<String, Object> mapFinding(CaseFinding f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.getId());
        m.put("finding", f.getFinding());
        m.put("severity", f.getSeverity());
        m.put("author_name", f.getAuthor() != null ? f.getAuthor().getName() : null);
        m.put("created_at", formatTs(f.getCreatedAt()));
        return m;
    }

    private Map<String, Object> mapRepairAction(RepairAction a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("action_taken", a.getActionTaken());
        m.put("parts_replaced", a.getPartsReplaced());
        m.put("duration_minutes", a.getDurationMinutes());
        m.put("technician_name", a.getTechnician() != null ? a.getTechnician().getName() : null);
        m.put("created_at", formatTs(a.getCreatedAt()));
        return m;
    }

    private boolean matchesSearch(Equipment eq, String q) {
        return containsIgnoreCase(eq.getQrIdentity(), q)
                || containsIgnoreCase(eq.getBrand(), q)
                || containsIgnoreCase(eq.getEquipmentType(), q)
                || containsIgnoreCase(eq.getModel(), q)
                || containsIgnoreCase(eq.getSerialNumber(), q)
                || containsIgnoreCase(eq.getLocation(), q)
                || containsIgnoreCase(eq.getOwner().getName(), q)
                || containsIgnoreCase(eq.getCategory().getName(), q);
    }

    private boolean containsIgnoreCase(String value, String q) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(q);
    }

    private String buildEquipmentName(Equipment eq) {
        return (eq.getBrand() + " " + eq.getEquipmentType()).trim();
    }

    private boolean isClosed(String status) {
        return status != null && CLOSED_STATUSES.contains(status.toUpperCase(Locale.ROOT));
    }

    private LocalDateTime resolveLastServiceAt(List<ServiceCase> cases) {
        if (cases.isEmpty()) return null;
        ServiceCase latest = cases.get(0);
        return latest.getResolvedAt() != null ? latest.getResolvedAt() : latest.getCreatedAt();
    }

    private String formatTs(LocalDateTime dt) {
        return dt != null ? dt.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null;
    }
}
