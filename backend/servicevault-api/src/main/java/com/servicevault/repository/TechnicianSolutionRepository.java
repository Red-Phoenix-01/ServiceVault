
package com.servicevault.repository;

import com.servicevault.entity.TechnicianSolution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TechnicianSolutionRepository
        extends JpaRepository<TechnicianSolution, String> {

    List<TechnicianSolution> findByVerificationStatus(String status);

    List<TechnicianSolution> findByCauseId(String causeId);

    List<TechnicianSolution> findByTechnicianId(String technicianId);

    List<TechnicianSolution> findByServiceCaseId(String caseId);

    long countByVerificationStatus(String status);
}
