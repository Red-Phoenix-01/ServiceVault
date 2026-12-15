package com.servicevault.repository;

import com.servicevault.entity.CaseFinding;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CaseFindingRepository extends JpaRepository<CaseFinding, String> {
    List<CaseFinding> findByServiceCaseIdOrderByCreatedAtAsc(String caseId);
}
