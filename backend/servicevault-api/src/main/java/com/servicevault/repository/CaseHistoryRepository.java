package com.servicevault.repository;

import com.servicevault.entity.CaseHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CaseHistoryRepository extends JpaRepository<CaseHistory, String> {
    List<CaseHistory> findByServiceCaseIdOrderByCreatedAtAsc(String caseId);
}
