
package com.servicevault.repository;

import com.servicevault.entity.ServiceCase;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceCaseRepository
        extends JpaRepository<ServiceCase, String> {

    List<ServiceCase> findByDiagnosedCauseId(String causeId);

    List<ServiceCase> findByTechnicianId(String technicianId);

    long countBySuccessfulTrue();
}
