package com.servicevault.repository;

import com.servicevault.entity.RepairAction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RepairActionRepository extends JpaRepository<RepairAction, String> {
    List<RepairAction> findByServiceCaseIdOrderByCreatedAtAsc(String caseId);
}
