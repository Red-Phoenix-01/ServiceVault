package com.servicevault.repository;

import com.servicevault.entity.HistoricalCase;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HistoricalCaseRepository extends JpaRepository<HistoricalCase, String> {
    List<HistoricalCase> findByCategoryId(String categoryId);
}
