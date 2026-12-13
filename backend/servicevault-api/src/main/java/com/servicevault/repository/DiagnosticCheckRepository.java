package com.servicevault.repository;

import com.servicevault.entity.DiagnosticCheck;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DiagnosticCheckRepository extends JpaRepository<DiagnosticCheck, String> {
    List<DiagnosticCheck> findByCategoryId(String categoryId);
}
