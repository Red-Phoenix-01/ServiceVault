
package com.servicevault.service;

import com.servicevault.entity.ServiceCase;
import com.servicevault.entity.Symptom;
import com.servicevault.entity.TechnicianSolution;
import com.servicevault.repository.ServiceCaseRepository;
import com.servicevault.repository.TechnicianSolutionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final ServiceCaseRepository serviceCaseRepository;
    private final TechnicianSolutionRepository solutionRepository;

    public DashboardService(
            ServiceCaseRepository serviceCaseRepository,
            TechnicianSolutionRepository solutionRepository) {
        this.serviceCaseRepository = serviceCaseRepository;
        this.solutionRepository = solutionRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard() {

        List<ServiceCase> cases = serviceCaseRepository.findAll();

        cases.sort(Comparator.comparing(
                ServiceCase::getCreatedAt,
                Comparator.nullsLast(Comparator.reverseOrder())
        ));

        List<TechnicianSolution> solutions = solutionRepository.findAll();

        long pendingReviews = solutions.stream()
                .filter(solution -> "pending".equalsIgnoreCase(
                        solution.getStatus()))
                .count();

        long successfulCases = cases.stream()
                .filter(ServiceCase::isSuccessful)
                .count();

        int totalCases = 20 + cases.size();

        int successfulRate = (int) Math.round(
                (78.0 + successfulCases)
                        / Math.max(1, 100 + cases.size()) * 100
        );

        List<Map<String, Object>> recentCases = cases.stream()
                .limit(5)
                .map(this::toCaseMap)
                .collect(Collectors.toList());

        List<Map<String, Object>> activeJobs = new ArrayList<>();

        Map<String, Object> demoJob = new LinkedHashMap<>();
        demoJob.put("id", "job_1048");
        demoJob.put("customer", "Anand Residence");
        demoJob.put("equipment", "LG Split AC · LS-Q18");
        demoJob.put("status", "In progress");
        demoJob.put("issue", "Cooling drops after warm-up");

        activeJobs.add(demoJob);

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("total_cases", totalCases);
        metrics.put("successful_rate", successfulRate);
        metrics.put("contributions", cases.size());
        metrics.put("pending_reviews", pendingReviews);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("active_jobs", activeJobs);
        response.put("recent_cases", recentCases);
        response.put("metrics", metrics);

        return response;
    }

    private Map<String, Object> toCaseMap(ServiceCase serviceCase) {

        Map<String, Object> item = new LinkedHashMap<>();

        item.put("id", serviceCase.getId());
        item.put("equipment_type", serviceCase.getEquipmentType());
        item.put("brand", serviceCase.getBrand());
        item.put("model", serviceCase.getModel());
        item.put("description", serviceCase.getProblemDescription());

        item.put("symptoms", serviceCase.getSymptoms().stream()
                .map(Symptom::getId)
                .collect(Collectors.toList()));

        item.put("cause_id",
                serviceCase.getDiagnosedCause() == null
                        ? null
                        : serviceCase.getDiagnosedCause().getId());

        item.put("actual_diagnosis", serviceCase.getActualDiagnosis());
        item.put("repair_performed", serviceCase.getResolution());
        item.put("outcome",
                serviceCase.isSuccessful() ? "resolved" : "follow_up");

        item.put("technician",
                serviceCase.getTechnician() == null
                        ? null
                        : serviceCase.getTechnician().getEmail());

        item.put("status", serviceCase.getStatus());
        item.put("knowledge_status", serviceCase.getKnowledgeStatus());

        item.put("created_at",
                serviceCase.getCreatedAt() == null
                        ? null
                        : serviceCase.getCreatedAt().format(
                                DateTimeFormatter.ISO_LOCAL_DATE_TIME));

        return item;
    }
}
