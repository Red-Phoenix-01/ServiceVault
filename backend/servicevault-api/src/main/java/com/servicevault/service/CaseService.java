package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CaseService {

    public static final Set<String> VALID_PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
    public static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
            "OPEN", Set.of("ASSIGNED"),
            "ASSIGNED", Set.of("IN_PROGRESS", "ASSIGNED"),
            "IN_PROGRESS", Set.of("WAITING_FOR_PARTS", "PENDING_REVIEW"),
            "WAITING_FOR_PARTS", Set.of("IN_PROGRESS", "PENDING_REVIEW"),
            "PENDING_REVIEW", Set.of("RESOLVED", "IN_PROGRESS"),
            "RESOLVED", Set.of("CLOSED"),
            "CLOSED", Set.of()
    );

    private final ServiceCaseRepository caseRepository;
    private final SymptomRepository symptomRepository;
    private final CauseRepository causeRepository;
    private final UserRepository userRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final EquipmentRepository equipmentRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final CaseFindingRepository findingRepository;
    private final RepairActionRepository repairActionRepository;
    private final CaseHistoryRepository historyRepository;
    private final ReviewRecordRepository reviewRecordRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final NotificationService notificationService;
    private final DiagnosisService diagnosisService;
    private final ObjectMapper objectMapper;

    public CaseService(
            ServiceCaseRepository caseRepository,
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            UserRepository userRepository,
            TechnicianSolutionRepository solutionRepository,
            EquipmentRepository equipmentRepository,
            EquipmentCategoryRepository categoryRepository,
            CaseFindingRepository findingRepository,
            RepairActionRepository repairActionRepository,
            CaseHistoryRepository historyRepository,
            ReviewRecordRepository reviewRecordRepository,
            KnowledgeArticleRepository articleRepository,
            NotificationService notificationService,
            DiagnosisService diagnosisService,
            ObjectMapper objectMapper) {
        this.caseRepository = caseRepository;
        this.symptomRepository = symptomRepository;
        this.causeRepository = causeRepository;
        this.userRepository = userRepository;
        this.solutionRepository = solutionRepository;
        this.equipmentRepository = equipmentRepository;
        this.categoryRepository = categoryRepository;
        this.findingRepository = findingRepository;
        this.repairActionRepository = repairActionRepository;
        this.historyRepository = historyRepository;
        this.reviewRecordRepository = reviewRecordRepository;
        this.articleRepository = articleRepository;
        this.notificationService = notificationService;
        this.diagnosisService = diagnosisService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listCases(
            User currentUser,
            String status,
            String categoryId,
            String priority,
            String equipmentId) {

        List<ServiceCase> cases = switch (currentUser.getRole()) {
            case CUSTOMER -> caseRepository.findByCustomerIdOrderByCreatedAtDesc(currentUser.getId());
            case TECHNICIAN -> caseRepository.findByTechnicianIdOrderByCreatedAtDesc(currentUser.getId());
            case SENIOR, MANAGER -> caseRepository.findAllByOrderByCreatedAtDesc();
        };

        return cases.stream()
                .filter(c -> status == null || status.isBlank() || status.equalsIgnoreCase(c.getStatus()))
                .filter(c -> categoryId == null || categoryId.isBlank() || categoryId.equalsIgnoreCase(c.getCategoryId()))
                .filter(c -> priority == null || priority.isBlank() || priority.equalsIgnoreCase(c.getPriority()))
                .filter(c -> equipmentId == null || equipmentId.isBlank()
                        || (c.getEquipment() != null && equipmentId.equals(c.getEquipment().getId())))
                .map(c -> mapCase(c, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCaseDetail(User currentUser, String id) {
        ServiceCase sc = requireAuthorizedCase(currentUser, id);
        return Map.of("case", mapCase(sc, true));
    }

    @Transactional
    public Map<String, Object> createServiceRequest(User currentUser, Map<String, Object> payload) {
        String description = optionalText(payload, "problem_description");
        if (description.isBlank()) {
            description = optionalText(payload, "description");
        }
        if (description.length() < 8) {
            throw new IllegalArgumentException("Problem description must be at least 8 characters.");
        }

        String equipmentId = optionalText(payload, "equipment_id");
        Equipment equipment = null;
        User customer = currentUser;

        if (!equipmentId.isBlank()) {
            equipment = equipmentRepository.findById(equipmentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Selected equipment not found."));
            if (currentUser.getRole() == User.Role.CUSTOMER
                    && !equipment.getOwner().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("You can only create service requests for your own equipment.");
            }
            customer = equipment.getOwner();
        } else if (currentUser.getRole() == User.Role.CUSTOMER) {
            throw new IllegalArgumentException("Please select registered equipment for your service request.");
        }

        String categoryId = equipment != null
                ? equipment.getCategory().getId()
                : diagnosisService.resolveCategoryId(optionalText(payload, "category_id"), optionalText(payload, "equipment_type"));
        String equipmentType = equipment != null ? equipment.getEquipmentType() : requiredText(payload, "equipment_type");
        String brand = equipment != null ? equipment.getBrand() : optionalText(payload, "brand");
        String model = equipment != null ? nonBlankOrDefault(equipment.getModel(), "Not provided")
                : nonBlankOrDefault(optionalText(payload, "model"), "Not provided");

        String priority = normalizePriority(optionalText(payload, "priority"));

        Set<Symptom> attachedSymptoms = resolveCanonicalSymptoms(payload.get("symptoms"));
        List<String> customSymptoms = extractCustomSymptoms(payload.get("symptoms"), payload.get("custom_symptoms"));

        if (attachedSymptoms.isEmpty()) {
            List<Symptom> catSymptoms = symptomRepository.findByCategoryId(categoryId);
            if (!catSymptoms.isEmpty()) {
                List<Map<String, Object>> deterministic = diagnosisService.extractDeterministic(description, categoryId, catSymptoms);
                Set<String> ids = deterministic.stream()
                        .map(m -> String.valueOf(m.get("id")))
                        .filter(id -> !id.startsWith("manual-"))
                        .collect(Collectors.toSet());
                if (!ids.isEmpty()) {
                    attachedSymptoms.addAll(symptomRepository.findAllById(ids));
                }
            }
        }

        ServiceCase sc = new ServiceCase();
        sc.setCustomer(customer);
        sc.setEquipment(equipment);
        sc.setCategoryId(categoryId);
        sc.setEquipmentType(equipmentType);
        sc.setBrand(brand);
        sc.setModel(model);
        sc.setProblemDescription(description);
        sc.setSymptoms(attachedSymptoms);
        sc.setCustomSymptomsJson(writeJsonSafe(customSymptoms));
        sc.setAiObservations(nonBlankOrNull(optionalText(payload, "ai_observations")));
        sc.setPriority(priority);
        sc.setStatus("OPEN");
        sc.setKnowledgeStatus("NOT_SUBMITTED");
        sc.setSuccessful(false);

        ServiceCase saved = caseRepository.save(sc);
        recordHistory(saved, currentUser, "CREATED", null, "OPEN",
                "Service request submitted for " + equipmentType + (brand.isBlank() ? "" : " (" + brand + ")"));

        notificationService.notifyRole(
                User.Role.MANAGER,
                "New Service Request " + saved.getCaseNumber(),
                customer.getName() + " requested service for " + equipmentType + " (" + priority + " priority).",
                "CASE_CREATED",
                saved.getId()
        );

        return Map.of(
                "case", mapCase(saved, true),
                "message", "Service request " + saved.getCaseNumber() + " submitted."
        );
    }

    @Transactional
    public Map<String, Object> assignCase(User manager, String id, Map<String, Object> payload) {
        if (manager.getRole() != User.Role.MANAGER) {
            throw new AccessDeniedException("Only managers can assign technicians.");
        }
        ServiceCase sc = findCase(id);
        if (List.of("RESOLVED", "CLOSED").contains(sc.getStatus())) {
            throw new IllegalArgumentException("Cannot assign a technician to a resolved or closed case.");
        }

        String techId = requiredText(payload, "technician_id");
        User technician = userRepository.findById(techId)
                .orElseThrow(() -> new ResourceNotFoundException("Technician not found."));

        if (!technician.isActive()
                || (technician.getRole() != User.Role.TECHNICIAN && technician.getRole() != User.Role.SENIOR)) {
            throw new IllegalArgumentException("Selected user must be an active technician or senior technician.");
        }

        String fromStatus = sc.getStatus();
        String nextStatus = "OPEN".equals(fromStatus) ? "ASSIGNED" : fromStatus;
        sc.setTechnician(technician);
        sc.setStatus(nextStatus);
        ServiceCase saved = caseRepository.save(sc);

        recordHistory(saved, manager, "ASSIGNED", fromStatus, nextStatus,
                "Assigned to " + technician.getName() + " (" + technician.getEmail() + ")");

        notificationService.notify(
                technician,
                "Case Assigned: " + saved.getCaseNumber(),
                "You have been assigned to " + saved.getEquipmentType() + " (" + saved.getPriority() + ").",
                "CASE_ASSIGNED",
                saved.getId()
        );
        if (saved.getCustomer() != null) {
            notificationService.notify(
                    saved.getCustomer(),
                    "Technician Assigned: " + saved.getCaseNumber(),
                    technician.getName() + " has been assigned to your service request.",
                    "CASE_ASSIGNED",
                    saved.getId()
            );
        }

        return Map.of(
                "case", mapCase(saved, true),
                "message", "Case assigned to " + technician.getName() + "."
        );
    }

    @Transactional
    public Map<String, Object> updateCaseStatus(User currentUser, String id, Map<String, Object> payload) {
        ServiceCase sc = requireAuthorizedCase(currentUser, id);
        String nextStatus = requiredText(payload, "status").toUpperCase(Locale.ROOT);
        String currentStatus = sc.getStatus();

        if (currentStatus.equals(nextStatus)) {
            return Map.of("case", mapCase(sc, true), "message", "Case status is already " + nextStatus + ".");
        }

        Set<String> allowedNext = ALLOWED_TRANSITIONS.getOrDefault(currentStatus, Set.of());
        if (!allowedNext.contains(nextStatus)) {
            throw new IllegalArgumentException(
                    "Invalid status transition from " + currentStatus + " to " + nextStatus + ".");
        }

        switch (nextStatus) {
            case "ASSIGNED" -> {
                if (currentUser.getRole() != User.Role.MANAGER || sc.getTechnician() == null) {
                    throw new AccessDeniedException("Only managers can transition a case to ASSIGNED with a technician.");
                }
            }
            case "IN_PROGRESS", "WAITING_FOR_PARTS" -> requireStaffAccess(currentUser, sc);
            case "PENDING_REVIEW" -> {
                requireStaffAccess(currentUser, sc);
                if (isBlank(sc.getActualDiagnosis()) || isBlank(sc.getRepairPerformed())) {
                    throw new IllegalArgumentException(
                            "Submit diagnosis and repair details via resolution before moving to PENDING_REVIEW.");
                }
            }
            case "RESOLVED" -> {
                if (currentUser.getRole() != User.Role.SENIOR && currentUser.getRole() != User.Role.MANAGER) {
                    throw new AccessDeniedException("Only Senior Technicians or Managers can mark a case RESOLVED.");
                }
            }
            case "CLOSED" -> {
                boolean isOwnerCustomer = currentUser.getRole() == User.Role.CUSTOMER
                        && sc.getCustomer() != null && sc.getCustomer().getId().equals(currentUser.getId());
                if (!isOwnerCustomer && currentUser.getRole() != User.Role.SENIOR && currentUser.getRole() != User.Role.MANAGER) {
                    throw new AccessDeniedException("Only the customer owner, Senior Technician, or Manager can close a resolved case.");
                }
            }
            default -> throw new IllegalArgumentException("Unsupported status: " + nextStatus);
        }

        sc.setStatus(nextStatus);
        if ("RESOLVED".equals(nextStatus) && sc.getResolvedAt() == null) {
            sc.setResolvedAt(LocalDateTime.now());
        }
        ServiceCase saved = caseRepository.save(sc);
        String note = optionalText(payload, "note");
        recordHistory(saved, currentUser, "STATUS_CHANGED", currentStatus, nextStatus,
                note.isBlank() ? "Status updated to " + nextStatus : note);

        if (saved.getCustomer() != null && !saved.getCustomer().getId().equals(currentUser.getId())) {
            notificationService.notify(
                    saved.getCustomer(),
                    "Case Update: " + saved.getCaseNumber(),
                    "Status changed from " + currentStatus + " to " + nextStatus + ".",
                    "STATUS_CHANGED",
                    saved.getId()
            );
        }

        return Map.of(
                "case", mapCase(saved, true),
                "message", "Case status updated to " + nextStatus + "."
        );
    }

    @Transactional
    public Map<String, Object> addFinding(User currentUser, String id, Map<String, Object> payload) {
        ServiceCase sc = requireAuthorizedCase(currentUser, id);
        requireStaffAccess(currentUser, sc);
        ensureNotClosed(sc);

        String findingText = requiredText(payload, "finding");
        String severity = optionalText(payload, "severity").toUpperCase(Locale.ROOT);
        if (!Set.of("INFO", "WARNING", "CRITICAL").contains(severity)) {
            severity = "INFO";
        }

        CaseFinding finding = new CaseFinding();
        finding.setServiceCase(sc);
        finding.setAuthor(currentUser);
        finding.setFinding(findingText);
        finding.setSeverity(severity);
        CaseFinding savedFinding = findingRepository.save(finding);

        String fromStatus = sc.getStatus();
        if ("ASSIGNED".equals(fromStatus)) {
            sc.setStatus("IN_PROGRESS");
            caseRepository.save(sc);
            recordHistory(sc, currentUser, "STATUS_CHANGED", fromStatus, "IN_PROGRESS",
                    "Technician started field investigation.");
        }
        recordHistory(sc, currentUser, "FINDING_ADDED", sc.getStatus(), sc.getStatus(),
                "[" + severity + "] " + findingText);

        return Map.of(
                "finding", mapFinding(savedFinding),
                "case", mapCase(sc, true),
                "message", "Field finding recorded."
        );
    }

    @Transactional
    public Map<String, Object> addRepairAction(User currentUser, String id, Map<String, Object> payload) {
        ServiceCase sc = requireAuthorizedCase(currentUser, id);
        requireStaffAccess(currentUser, sc);
        ensureNotClosed(sc);

        String actionTaken = requiredText(payload, "action_taken");
        String partsReplaced = optionalText(payload, "parts_replaced");
        Integer durationMinutes = parseOptionalPositiveInt(payload.get("duration_minutes"), "duration_minutes");

        RepairAction action = new RepairAction();
        action.setServiceCase(sc);
        action.setTechnician(currentUser);
        action.setActionTaken(actionTaken);
        action.setPartsReplaced(nonBlankOrNull(partsReplaced));
        action.setDurationMinutes(durationMinutes);
        RepairAction savedAction = repairActionRepository.save(action);

        if (!partsReplaced.isBlank()) {
            String existingParts = sc.getPartsUsed() != null ? sc.getPartsUsed().trim() : "";
            sc.setPartsUsed(existingParts.isBlank() ? partsReplaced : existingParts + ", " + partsReplaced);
        }

        String fromStatus = sc.getStatus();
        if ("ASSIGNED".equals(fromStatus)) {
            sc.setStatus("IN_PROGRESS");
        }
        caseRepository.save(sc);
        if ("ASSIGNED".equals(fromStatus)) {
            recordHistory(sc, currentUser, "STATUS_CHANGED", fromStatus, "IN_PROGRESS",
                    "Technician started repair work.");
        }
        recordHistory(sc, currentUser, "REPAIR_LOGGED", sc.getStatus(), sc.getStatus(),
                actionTaken + (partsReplaced.isBlank() ? "" : " (Parts: " + partsReplaced + ")"));

        return Map.of(
                "repair_action", mapRepairAction(savedAction),
                "case", mapCase(sc, true),
                "message", "Repair action logged."
        );
    }

    @Transactional
    public Map<String, Object> resolveCase(User currentUser, String id, Map<String, Object> payload) {
        ServiceCase sc = requireAuthorizedCase(currentUser, id);
        requireStaffAccess(currentUser, sc);
        if (List.of("RESOLVED", "CLOSED").contains(sc.getStatus())) {
            throw new IllegalArgumentException("Case is already " + sc.getStatus() + ".");
        }
        if ("OPEN".equals(sc.getStatus()) && sc.getTechnician() == null && currentUser.getRole() == User.Role.TECHNICIAN) {
            throw new IllegalArgumentException("Case must be assigned before submitting a resolution.");
        }

        String actualDiagnosis = requiredText(payload, "actual_diagnosis");
        String repairPerformed = requiredText(payload, "repair_performed");
        String outcome = normalizeOutcome(optionalText(payload, "outcome"));
        String partsUsed = optionalText(payload, "parts_used");
        Integer resolutionMinutes = parseOptionalPositiveInt(payload.get("resolution_minutes"), "resolution_minutes");
        String checkResultsJson = serializeCheckResults(payload.get("check_results"));

        String causeId = optionalText(payload, "cause_id");
        Cause cause = causeId.isBlank() ? sc.getDiagnosedCause() : causeRepository.findById(causeId)
                .orElseThrow(() -> new IllegalArgumentException("Selected diagnostic cause does not exist."));

        if (sc.getTechnician() == null) {
            sc.setTechnician(currentUser);
        }

        String fromStatus = sc.getStatus();
        boolean resolvedOutcome = "resolved".equals(outcome);
        String nextStatus = resolvedOutcome ? "PENDING_REVIEW" : "WAITING_FOR_PARTS";

        sc.setDiagnosedCause(cause);
        sc.setActualDiagnosis(actualDiagnosis);
        sc.setRepairPerformed(repairPerformed);
        sc.setResolution(repairPerformed);
        if (!partsUsed.isBlank()) {
            sc.setPartsUsed(partsUsed);
        }
        sc.setOutcome(outcome);
        if (resolutionMinutes != null) {
            sc.setResolutionMinutes(resolutionMinutes);
        }
        if (checkResultsJson != null) {
            sc.setCheckResultsJson(checkResultsJson);
        }
        sc.setSuccessful(resolvedOutcome);
        sc.setStatus(nextStatus);

        if (resolvedOutcome) {
            sc.setResolvedAt(LocalDateTime.now());
            sc.setKnowledgeStatus("pending_review");
        } else {
            sc.setKnowledgeStatus("NOT_SUBMITTED");
        }

        ServiceCase saved = caseRepository.save(sc);
        boolean knowledgeAdded = false;

        if (resolvedOutcome && cause != null) {
            knowledgeAdded = createPendingSolution(saved, cause, currentUser, repairPerformed, partsUsed);
        }

        recordHistory(saved, currentUser, resolvedOutcome ? "RESOLUTION_SUBMITTED" : "FOLLOW_UP_RECORDED",
                fromStatus, nextStatus,
                actualDiagnosis + " — " + repairPerformed);

        if (resolvedOutcome) {
            notificationService.notifyRole(
                    User.Role.SENIOR,
                    "Resolution Pending Review: " + saved.getCaseNumber(),
                    currentUser.getName() + " submitted resolution for " + saved.getEquipmentType() + ".",
                    "CASE_PENDING_REVIEW",
                    saved.getId()
            );
            if (saved.getCustomer() != null) {
                notificationService.notify(
                        saved.getCustomer(),
                        "Service Resolution Submitted: " + saved.getCaseNumber(),
                        "Technician submitted field resolution; awaiting senior verification.",
                        "CASE_PENDING_REVIEW",
                        saved.getId()
                );
            }
        }

        return Map.of(
                "case", mapCase(saved, true),
                "knowledge_added", knowledgeAdded,
                "message", resolvedOutcome
                        ? "Resolution submitted for senior verification."
                        : "Case updated as unresolved / waiting for parts."
        );
    }

    @Transactional
    public Map<String, Object> reviewCase(User reviewer, String id, Map<String, Object> payload) {
        if (reviewer.getRole() != User.Role.SENIOR && reviewer.getRole() != User.Role.MANAGER) {
            throw new AccessDeniedException("Only Senior Technicians or Managers can review case resolutions.");
        }
        ServiceCase sc = findCase(id);
        if (!"PENDING_REVIEW".equals(sc.getStatus())) {
            throw new IllegalArgumentException("Only cases in PENDING_REVIEW status can be reviewed.");
        }

        String action = requiredText(payload, "action").toLowerCase(Locale.ROOT);
        String note = optionalText(payload, "note");
        boolean approve = Set.of("approve", "verify", "approved").contains(action);
        boolean reject = Set.of("reject", "request_changes", "changes_requested").contains(action);
        if (!approve && !reject) {
            throw new IllegalArgumentException("Review action must be approve or reject.");
        }
        if (reject && note.isBlank()) {
            throw new IllegalArgumentException("Please provide a review note when requesting changes.");
        }

        String fromStatus = sc.getStatus();
        String nextStatus = approve ? "RESOLVED" : "IN_PROGRESS";

        sc.setStatus(nextStatus);
        sc.setReviewedBy(reviewer);
        sc.setReviewedAt(LocalDateTime.now());
        sc.setReviewNote(nonBlankOrNull(note));
        if (approve) {
            sc.setSuccessful(true);
            sc.setKnowledgeStatus("verified");
            if (sc.getResolvedAt() == null) {
                sc.setResolvedAt(LocalDateTime.now());
            }
        } else {
            sc.setSuccessful(false);
            sc.setKnowledgeStatus("changes_requested");
        }
        ServiceCase saved = caseRepository.save(sc);

        // Update any linked pending solutions
        for (TechnicianSolution sol : solutionRepository.findByServiceCaseId(saved.getId())) {
            sol.setReviewer(reviewer);
            sol.setReviewedAt(LocalDateTime.now());
            sol.setReviewNote(note);
            if (approve) {
                sol.setVerified(true);
                sol.setVerificationStatus("VERIFIED");
                sol.setStatus("verified");
            } else {
                sol.setVerified(false);
                sol.setVerificationStatus("CHANGES_REQUESTED");
                sol.setStatus("modified");
            }
            solutionRepository.save(sol);
        }

        if (approve && Boolean.TRUE.equals(payload.get("publish_to_kb"))) {
            KnowledgeArticle article = new KnowledgeArticle();
            article.setCategoryId(saved.getCategoryId());
            article.setEquipmentType(saved.getEquipmentType());
            article.setTitle(nonBlankOrDefault(saved.getActualDiagnosis(), saved.getEquipmentType() + " Resolution"));
            article.setSummary(nonBlankOrDefault(saved.getProblemDescription(), "Verified field case resolution."));
            article.setRepairSolution(saved.getRepairPerformed());
            article.setCause(saved.getDiagnosedCause());
            article.setAuthor(saved.getTechnician());
            article.setApprovedBy(reviewer);
            article.setStatus("PUBLISHED");
            articleRepository.save(article);
        }

        ReviewRecord reviewRecord = new ReviewRecord();
        reviewRecord.setTargetType("SERVICE_CASE");
        reviewRecord.setTargetId(saved.getId());
        reviewRecord.setReviewer(reviewer);
        reviewRecord.setDecision(approve ? "APPROVED" : "CHANGES_REQUESTED");
        reviewRecord.setNote(note);
        reviewRecordRepository.save(reviewRecord);

        recordHistory(saved, reviewer, approve ? "REVIEW_APPROVED" : "REVIEW_REJECTED",
                fromStatus, nextStatus,
                note.isBlank() ? (approve ? "Resolution approved by " + reviewer.getName() : "Changes requested") : note);

        if (saved.getTechnician() != null) {
            notificationService.notify(
                    saved.getTechnician(),
                    approve ? "Resolution Approved: " + saved.getCaseNumber()
                            : "Changes Requested: " + saved.getCaseNumber(),
                    approve
                            ? reviewer.getName() + " approved your resolution for " + saved.getEquipmentType() + "."
                            : reviewer.getName() + " requested additional investigation: " + note,
                    approve ? "REVIEW_APPROVED" : "REVIEW_REJECTED",
                    saved.getId()
            );
        }
        if (approve && saved.getCustomer() != null) {
            notificationService.notify(
                    saved.getCustomer(),
                    "Case Resolved: " + saved.getCaseNumber(),
                    "Your service case has been verified and marked resolved.",
                    "CASE_RESOLVED",
                    saved.getId()
            );
        }

        return Map.of(
                "case", mapCase(saved, true),
                "message", approve ? "Case resolution approved and marked RESOLVED."
                        : "Changes requested; case returned to IN_PROGRESS."
        );
    }

    /**
     * Preserved & repaired quick diagnosis capture endpoint (POST /api/cases).
     */
    @Transactional
    public Map<String, Object> createCase(Map<String, Object> payload, String authenticatedEmail) {
        String equipmentType = requiredText(payload, "equipment_type");
        String description = requiredText(payload, "description");
        String actualDiagnosis = requiredText(payload, "actual_diagnosis");
        String repairPerformed = requiredText(payload, "repair_performed");
        String outcome = normalizeOutcome(requiredText(payload, "outcome"));

        if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
            throw new IllegalArgumentException("Authenticated staff email is missing.");
        }

        User staffUser = userRepository.findByEmail(authenticatedEmail.toLowerCase(Locale.ROOT).trim())
                .orElseThrow(() -> new IllegalArgumentException("Authenticated staff account does not exist."));

        if (staffUser.getRole() == User.Role.CUSTOMER) {
            throw new AccessDeniedException("Customers must submit service requests via /api/cases/request.");
        }

        Set<Symptom> foundSymptoms = resolveCanonicalSymptoms(payload.get("symptoms"));
        List<String> customSymptoms = extractCustomSymptoms(payload.get("symptoms"), payload.get("custom_symptoms"));

        if (foundSymptoms.isEmpty() && customSymptoms.isEmpty()) {
            throw new IllegalArgumentException("At least one symptom or observation is required.");
        }

        String causeId = optionalText(payload, "cause_id");
        Cause cause = null;
        if (!causeId.isBlank()) {
            cause = causeRepository.findById(causeId)
                    .orElseThrow(() -> new IllegalArgumentException("Selected diagnostic cause does not exist."));
        }

        String equipmentId = optionalText(payload, "equipment_id");
        Equipment equipment = null;
        if (!equipmentId.isBlank()) {
            equipment = equipmentRepository.findById(equipmentId).orElse(null);
        }

        String categoryId = equipment != null
                ? equipment.getCategory().getId()
                : diagnosisService.resolveCategoryId(optionalText(payload, "category_id"), equipmentType);

        String brand = optionalText(payload, "brand");
        String model = optionalText(payload, "model");
        String partsUsed = optionalText(payload, "parts_used");
        Integer resolutionMinutes = parseOptionalPositiveInt(payload.get("resolution_minutes"), "resolution_minutes");
        String checkResultsJson = serializeCheckResults(payload.getOrDefault("check_results", Collections.emptyList()));

        boolean resolvedOutcome = "resolved".equals(outcome);

        ServiceCase serviceCase = new ServiceCase();
        serviceCase.setEquipment(equipment);
        if (equipment != null) {
            serviceCase.setCustomer(equipment.getOwner());
        }
        serviceCase.setCategoryId(categoryId);
        serviceCase.setEquipmentType(equipmentType);
        serviceCase.setBrand(brand);
        serviceCase.setModel(model.isBlank() ? "Not provided" : model);
        serviceCase.setProblemDescription(description);
        serviceCase.setSymptoms(foundSymptoms);
        serviceCase.setCustomSymptomsJson(writeJsonSafe(customSymptoms));
        serviceCase.setDiagnosedCause(cause);
        serviceCase.setTechnician(staffUser);
        serviceCase.setActualDiagnosis(actualDiagnosis);
        serviceCase.setResolution(repairPerformed);
        serviceCase.setRepairPerformed(repairPerformed);
        serviceCase.setPartsUsed(nonBlankOrNull(partsUsed));
        serviceCase.setOutcome(outcome);
        serviceCase.setResolutionMinutes(resolutionMinutes != null ? resolutionMinutes : 0);
        serviceCase.setCheckResultsJson(checkResultsJson);
        serviceCase.setSuccessful(resolvedOutcome);
        serviceCase.setStatus(resolvedOutcome ? "PENDING_REVIEW" : "IN_PROGRESS");
        serviceCase.setKnowledgeStatus(resolvedOutcome ? "pending_review" : "NOT_SUBMITTED");
        if (resolvedOutcome) {
            serviceCase.setResolvedAt(LocalDateTime.now());
        }

        ServiceCase savedCase = caseRepository.save(serviceCase);
        recordHistory(savedCase, staffUser, "DIAGNOSIS_CAPTURED", null, savedCase.getStatus(),
                actualDiagnosis + " — " + repairPerformed);

        boolean knowledgeAdded = false;
        if (resolvedOutcome && cause != null) {
            knowledgeAdded = createPendingSolution(savedCase, cause, staffUser, repairPerformed, partsUsed);
        }

        if (resolvedOutcome) {
            notificationService.notifyRole(
                    User.Role.SENIOR,
                    "Field Resolution Captured: " + savedCase.getCaseNumber(),
                    staffUser.getName() + " captured resolution for " + equipmentType + ".",
                    "CASE_PENDING_REVIEW",
                    savedCase.getId()
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("case", mapCase(savedCase, true));
        response.put("knowledge_added", knowledgeAdded);
        response.put("message", resolvedOutcome
                ? "Case successfully captured. Your resolution will improve future recommendations."
                : "Case recorded for follow-up investigation.");
        return response;
    }

    public Map<String, Object> mapCase(ServiceCase sc, boolean includeDetails) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", sc.getId());
        item.put("case_number", sc.getCaseNumber());
        item.put("customer_id", sc.getCustomer() != null ? sc.getCustomer().getId() : null);
        item.put("customer_name", sc.getCustomer() != null ? sc.getCustomer().getName() : null);
        item.put("customer_email", sc.getCustomer() != null ? sc.getCustomer().getEmail() : null);
        item.put("customer_phone", sc.getCustomer() != null ? sc.getCustomer().getPhone() : null);
        item.put("equipment_id", sc.getEquipment() != null ? sc.getEquipment().getId() : null);
        item.put("category_id", sc.getCategoryId());
        item.put("category_name", categoryRepository.findById(sc.getCategoryId())
                .map(EquipmentCategory::getName).orElse(sc.getCategoryId()));
        item.put("equipment_type", sc.getEquipmentType());
        item.put("brand", sc.getBrand());
        item.put("model", sc.getModel());
        item.put("problem_description", sc.getProblemDescription());
        item.put("description", sc.getProblemDescription());
        item.put("symptoms", sc.getSymptoms().stream().map(Symptom::getId).sorted().toList());
        item.put("symptom_labels", sc.getSymptoms().stream().map(Symptom::getLabel).sorted().toList());
        item.put("custom_symptoms", parseStringList(sc.getCustomSymptomsJson()));
        item.put("ai_observations", sc.getAiObservations());
        item.put("priority", sc.getPriority());
        item.put("cause_id", sc.getDiagnosedCause() != null ? sc.getDiagnosedCause().getId() : null);
        item.put("technician_id", sc.getTechnician() != null ? sc.getTechnician().getId() : null);
        item.put("technician", sc.getTechnician() != null ? sc.getTechnician().getEmail() : null);
        item.put("technician_name", sc.getTechnician() != null ? sc.getTechnician().getName() : null);
        item.put("actual_diagnosis", sc.getActualDiagnosis());
        item.put("repair_performed", sc.getRepairPerformed());
        item.put("resolution", sc.getResolution());
        item.put("parts_used", sc.getPartsUsed());
        item.put("outcome", sc.getOutcome());
        item.put("resolution_minutes", sc.getResolutionMinutes());
        item.put("check_results", parseCheckResults(sc.getCheckResultsJson()));
        item.put("successful", sc.isSuccessful());
        item.put("status", sc.getStatus());
        item.put("knowledge_status", sc.getKnowledgeStatus());
        item.put("review_note", sc.getReviewNote());
        item.put("reviewed_by", sc.getReviewedBy() != null ? sc.getReviewedBy().getName() : null);
        item.put("reviewed_at", formatTs(sc.getReviewedAt()));
        item.put("resolved_at", formatTs(sc.getResolvedAt()));
        item.put("created_at", formatTs(sc.getCreatedAt()));
        item.put("updated_at", formatTs(sc.getUpdatedAt()));

        if (includeDetails) {
            item.put("findings", findingRepository.findByServiceCaseIdOrderByCreatedAtAsc(sc.getId())
                    .stream().map(this::mapFinding).toList());
            item.put("repair_actions", repairActionRepository.findByServiceCaseIdOrderByCreatedAtAsc(sc.getId())
                    .stream().map(this::mapRepairAction).toList());
            item.put("history", historyRepository.findByServiceCaseIdOrderByCreatedAtAsc(sc.getId())
                    .stream().map(this::mapHistory).toList());
            item.put("reviews", reviewRecordRepository.findByTargetTypeAndTargetIdOrderByCreatedAtDesc("SERVICE_CASE", sc.getId())
                    .stream().map(r -> {
                        Map<String, Object> rm = new LinkedHashMap<>();
                        rm.put("id", r.getId());
                        rm.put("decision", r.getDecision());
                        rm.put("note", r.getNote());
                        rm.put("reviewer", r.getReviewer().getName());
                        rm.put("created_at", formatTs(r.getCreatedAt()));
                        return rm;
                    }).toList());
        }
        return item;
    }

    public ServiceCase requireAuthorizedCase(User currentUser, String caseId) {
        ServiceCase sc = findCase(caseId);
        switch (currentUser.getRole()) {
            case CUSTOMER -> {
                boolean ownsCase = sc.getCustomer() != null && sc.getCustomer().getId().equals(currentUser.getId());
                boolean ownsEquipment = sc.getEquipment() != null
                        && sc.getEquipment().getOwner().getId().equals(currentUser.getId());
                if (!ownsCase && !ownsEquipment) {
                    throw new AccessDeniedException("You do not have permission to access this service case.");
                }
            }
            case TECHNICIAN -> {
                if (sc.getTechnician() == null || !sc.getTechnician().getId().equals(currentUser.getId())) {
                    throw new AccessDeniedException("Technicians can only access service cases assigned to them.");
                }
            }
            case SENIOR, MANAGER -> {
                // Authorized for operational oversight & review
            }
        }
        return sc;
    }

    private ServiceCase findCase(String id) {
        return caseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service case not found."));
    }

    private void requireStaffAccess(User user, ServiceCase sc) {
        if (user.getRole() == User.Role.CUSTOMER) {
            throw new AccessDeniedException("Customers cannot perform technician operations on service cases.");
        }
        if (user.getRole() == User.Role.TECHNICIAN
                && (sc.getTechnician() == null || !sc.getTechnician().getId().equals(user.getId()))) {
            throw new AccessDeniedException("Only the assigned technician can update this case.");
        }
    }

    private void ensureNotClosed(ServiceCase sc) {
        if ("CLOSED".equals(sc.getStatus())) {
            throw new IllegalArgumentException("Closed cases cannot be modified.");
        }
    }

    private boolean createPendingSolution(
            ServiceCase sc,
            Cause cause,
            User author,
            String repairPerformed,
            String partsUsed) {
        TechnicianSolution contribution = new TechnicianSolution();
        contribution.setServiceCase(sc);
        contribution.setCause(cause);
        contribution.setTechnician(author);
        contribution.setSolution(repairPerformed);
        contribution.setPartsUsed(nonBlankOrNull(partsUsed));
        contribution.setAuthor(author.getName() + " (" + author.getEmail() + ")");
        contribution.setUpvotes(0);
        contribution.setSuccessfulResolutions(1);
        contribution.setVerified(false);
        contribution.setVerificationStatus("PENDING");
        contribution.setStatus("pending");
        contribution.setEquipmentCategory(sc.getEquipmentType());
        contribution.setCategoryId(sc.getCategoryId());
        contribution.setTechnicianNotes("Captured from field case " + sc.getCaseNumber() + ".");
        solutionRepository.save(contribution);
        return true;
    }

    private void recordHistory(
            ServiceCase sc,
            User actor,
            String eventType,
            String fromStatus,
            String toStatus,
            String note) {
        CaseHistory h = new CaseHistory();
        h.setServiceCase(sc);
        h.setActor(actor);
        h.setActorName(actor != null ? actor.getName() : "System");
        h.setEventType(eventType);
        h.setFromStatus(fromStatus);
        h.setToStatus(toStatus);
        h.setNote(note);
        historyRepository.save(h);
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

    private Map<String, Object> mapHistory(CaseHistory h) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", h.getId());
        m.put("event_type", h.getEventType());
        m.put("from_status", h.getFromStatus());
        m.put("to_status", h.getToStatus());
        m.put("actor_name", h.getActorName());
        m.put("note", h.getNote());
        m.put("created_at", formatTs(h.getCreatedAt()));
        return m;
    }

    private Set<Symptom> resolveCanonicalSymptoms(Object rawSymptoms) {
        if (!(rawSymptoms instanceof List<?> list) || list.isEmpty()) {
            return new HashSet<>();
        }
        List<String> ids = list.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .filter(id -> !id.startsWith("manual-") && !id.startsWith("custom-"))
                .distinct()
                .toList();
        if (ids.isEmpty()) return new HashSet<>();
        return new HashSet<>(symptomRepository.findAllById(ids));
    }

    private List<String> extractCustomSymptoms(Object rawSymptoms, Object rawCustom) {
        List<String> custom = new ArrayList<>();
        if (rawCustom instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof String s && !s.isBlank()) {
                    custom.add(s.trim());
                }
            }
        }
        if (rawSymptoms instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof String s && (s.startsWith("manual-") || s.startsWith("custom-"))) {
                    if (!custom.contains(s)) custom.add(s);
                }
            }
        }
        return custom;
    }

    private String normalizePriority(String raw) {
        if (raw == null || raw.isBlank()) return "MEDIUM";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PRIORITIES.contains(up)) {
            throw new IllegalArgumentException("Priority must be LOW, MEDIUM, HIGH, or CRITICAL.");
        }
        return up;
    }

    private String normalizeOutcome(String raw) {
        if (raw == null || raw.isBlank()) return "resolved";
        String low = raw.trim().toLowerCase(Locale.ROOT);
        if (low.equals("resolved") || low.equals("unresolved") || low.equals("follow_up")) {
            return low;
        }
        throw new IllegalArgumentException("Outcome must be resolved, unresolved, or follow_up.");
    }

    private Integer parseOptionalPositiveInt(Object raw, String field) {
        if (raw == null) return null;
        if (raw instanceof Number n) {
            int val = n.intValue();
            if (val < 0) throw new IllegalArgumentException(field + " cannot be negative.");
            return val;
        }
        if (raw instanceof String s && !s.isBlank()) {
            try {
                int val = Integer.parseInt(s.trim());
                if (val < 0) throw new IllegalArgumentException(field + " cannot be negative.");
                return val;
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException(field + " must be a number.");
            }
        }
        return null;
    }

    private String serializeCheckResults(Object raw) {
        if (raw == null) return null;
        if (!(raw instanceof List<?>)) {
            throw new IllegalArgumentException("check_results must be a list.");
        }
        try {
            return objectMapper.writeValueAsString(raw);
        } catch (JacksonException e) {
            throw new IllegalArgumentException("Unable to serialize check_results.");
        }
    }

    private List<?> parseCheckResults(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, List.class);
        } catch (JacksonException e) {
            return Collections.emptyList();
        }
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            List<?> list = objectMapper.readValue(json, List.class);
            return list.stream().filter(String.class::isInstance).map(String.class::cast).toList();
        } catch (JacksonException e) {
            return Collections.emptyList();
        }
    }

    private String writeJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JacksonException e) {
            return "[]";
        }
    }

    private String requiredText(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (!(value instanceof String text) || text.isBlank()) {
            throw new IllegalArgumentException(key + " is required.");
        }
        return text.trim();
    }

    private String optionalText(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        return value instanceof String text ? text.trim() : "";
    }

    private String nonBlankOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private String nonBlankOrDefault(String s, String def) {
        return s == null || s.isBlank() ? def : s.trim();
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private String formatTs(LocalDateTime ts) {
        return ts != null ? ts.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null;
    }
}
