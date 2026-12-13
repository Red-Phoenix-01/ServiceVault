package com.servicevault.repository;

import com.servicevault.entity.ServiceCase;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceCaseRepository extends JpaRepository<ServiceCase, String> {

    List<ServiceCase> findByDiagnosedCauseId(String causeId);

    List<ServiceCase> findByTechnicianIdOrderByCreatedAtDesc(String technicianId);

    List<ServiceCase> findByCustomerIdOrderByCreatedAtDesc(String customerId);

    List<ServiceCase> findByEquipmentIdOrderByCreatedAtDesc(String equipmentId);

    List<ServiceCase> findAllByOrderByCreatedAtDesc();

    List<ServiceCase> findByStatusOrderByCreatedAtDesc(String status);

    long countBySuccessfulTrue();
}
