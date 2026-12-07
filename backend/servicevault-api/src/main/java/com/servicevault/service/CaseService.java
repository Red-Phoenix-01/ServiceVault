
package com.servicevault.service;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import com.servicevault.entity.*;
import com.servicevault.repository.*;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CaseService {

    private final ServiceCaseRepository caseRepository;
    private final SymptomRepository symptomRepository;
    private final CauseRepository causeRepository;
    private final UserRepository userRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final ObjectMapper objectMapper;

    public CaseService(
            ServiceCaseRepository caseRepository,
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            UserRepository userRepository,
            TechnicianSolutionRepository solutionRepository,
            ObjectMapper objectMapper) {

        this.caseRepository = caseRepository;
        this.symptomRepository = symptomRepository;
        this.causeRepository = causeRepository;
        this.userRepository = userRepository;
        this.solutionRepository = solutionRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public Map<String, Object> createCase(
        Map<String, Object> payload,
        String authenticatedEmail) {

        String equipmentType = requiredText(payload, "equipment_type");
        String description = requiredText(payload, "description");
        String causeId = requiredText(payload, "cause_id");
        String actualDiagnosis = requiredText(payload, "actual_diagnosis");
        String repairPerformed = requiredText(payload, "repair_performed");
        String outcome = requiredText(payload, "outcome").toLowerCase(Locale.ROOT);


        if (!outcome.equals("resolved") && !outcome.equals("follow_up")) {
            throw new IllegalArgumentException(
                    "Outcome must be resolved or follow_up.");
        }

        Object rawSymptoms = payload.get("symptoms");
        if (!(rawSymptoms instanceof List<?> symptomList)
                || symptomList.isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one symptom is required.");
        }

        List<String> symptomIds = symptomList.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .distinct()
                .toList();

        if (symptomIds.isEmpty() || symptomIds.size() != symptomList.size()) {
            throw new IllegalArgumentException(
                    "Symptoms must contain valid symptom IDs.");
        }

        List<Symptom> foundSymptoms = symptomRepository.findAllById(symptomIds);

        if (foundSymptoms.size() != symptomIds.size()) {
            throw new IllegalArgumentException(
                    "One or more symptom IDs do not exist.");
        }

        Cause cause = causeRepository.findById(causeId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Selected diagnostic cause does not exist."));

        if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
            throw new IllegalArgumentException(
                "Authenticated technician email is missing.");
        }

        String userEmail = authenticatedEmail
                .toLowerCase(Locale.ROOT)
                .trim();

        User technician = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Authenticated technician account does not exist."));

        if (technician.getRole() != User.Role.TECHNICIAN) {
            throw new IllegalArgumentException(
                    "The supplied account is not a technician account.");
        }

        String brand = optionalText(payload, "brand");
        String model = optionalText(payload, "model");

        int resolutionMinutes = 0;
        Object minutesValue = payload.get("resolution_minutes");

        if (minutesValue instanceof Number number) {
            resolutionMinutes = number.intValue();
        } else if (minutesValue != null) {
            throw new IllegalArgumentException(
                    "resolution_minutes must be a number.");
        }

        if (resolutionMinutes < 0) {
            throw new IllegalArgumentException(
                    "resolution_minutes cannot be negative.");
        }

        Object checkResults = payload.getOrDefault(
                "check_results", Collections.emptyList());

        if (!(checkResults instanceof List<?>)) {
            throw new IllegalArgumentException(
                    "check_results must be a list.");
        }

        String checkResultsJson;
        try {
            checkResultsJson = objectMapper.writeValueAsString(checkResults);
        } catch (JacksonException e) {
            throw new IllegalArgumentException(
                    "Unable to process diagnostic check results.");
        }

        ServiceCase serviceCase = new ServiceCase();
        serviceCase.setEquipmentType(equipmentType);
        serviceCase.setBrand(brand);
        serviceCase.setModel(model.isBlank() ? "Not provided" : model);
        serviceCase.setProblemDescription(description);
        serviceCase.setSymptoms(new HashSet<>(foundSymptoms));
        serviceCase.setDiagnosedCause(cause);
        serviceCase.setTechnician(technician);
        serviceCase.setActualDiagnosis(actualDiagnosis);
        serviceCase.setResolution(repairPerformed);
        serviceCase.setRepairPerformed(repairPerformed);
        serviceCase.setOutcome(outcome);
        serviceCase.setResolutionMinutes(resolutionMinutes);
        serviceCase.setCheckResultsJson(checkResultsJson);
        serviceCase.setSuccessful(outcome.equals("resolved"));
        serviceCase.setStatus(
                outcome.equals("resolved") ? "COMPLETED" : "FOLLOW_UP");
        serviceCase.setKnowledgeStatus("pending_review");

        ServiceCase savedCase = caseRepository.save(serviceCase);

        boolean knowledgeAdded = outcome.equals("resolved");

        if (knowledgeAdded) {
            TechnicianSolution contribution = new TechnicianSolution();

            contribution.setServiceCase(savedCase);
            contribution.setCause(cause);
            contribution.setTechnician(technician);
            contribution.setSolution(repairPerformed);
            contribution.setAuthor(technician.getEmail());
            contribution.setUpvotes(0);
            contribution.setSuccessfulResolutions(1);
            contribution.setVerified(false);
            contribution.setVerificationStatus("PENDING");
            contribution.setStatus("pending");
            contribution.setEquipmentCategory(equipmentType);
            contribution.setTechnicianNotes(
                    "Newly captured from a resolved field case.");

            solutionRepository.save(contribution);
        }

        return buildResponse(savedCase, knowledgeAdded);
    }

    private String requiredText(Map<String, Object> payload, String key) {
        Object value = payload.get(key);

        if (!(value instanceof String text) || text.isBlank()) {
            throw new IllegalArgumentException(
                    key + " is required.");
        }

        return text.trim();
    }

    private String optionalText(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        return value instanceof String text ? text.trim() : "";
    }

    private Map<String, Object> buildResponse(
            ServiceCase serviceCase, boolean knowledgeAdded) {

        Map<String, Object> caseData = new LinkedHashMap<>();

        caseData.put("id", serviceCase.getId());
        caseData.put("equipment_type", serviceCase.getEquipmentType());
        caseData.put("brand", serviceCase.getBrand());
        caseData.put("model", serviceCase.getModel());
        caseData.put("description", serviceCase.getProblemDescription());

        caseData.put("symptoms", serviceCase.getSymptoms().stream()
                .map(Symptom::getId)
                .collect(Collectors.toList()));

        caseData.put("cause_id", serviceCase.getDiagnosedCause().getId());
        caseData.put("actual_diagnosis", serviceCase.getActualDiagnosis());
        caseData.put("repair_performed", serviceCase.getRepairPerformed());
        caseData.put("outcome", serviceCase.getOutcome());
        caseData.put("resolution_minutes", serviceCase.getResolutionMinutes());

        try {
            caseData.put("check_results",
                    objectMapper.readValue(
                            serviceCase.getCheckResultsJson(),
                            List.class));
        } catch (JacksonException e) {
            caseData.put("check_results", Collections.emptyList());
        }

        caseData.put("technician", serviceCase.getTechnician().getEmail());
        caseData.put("created_at", serviceCase.getCreatedAt());

        caseData.put("knowledge_status",
                serviceCase.getKnowledgeStatus());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("case", caseData);
        response.put("knowledge_added", knowledgeAdded);
        response.put("message", knowledgeAdded
                ? "Case successfully captured. Your resolution will improve future recommendations."
                : "Case recorded for follow-up review.");

        return response;
    }
}
