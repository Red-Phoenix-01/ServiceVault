package com.servicevault.repository;

import com.servicevault.entity.Symptom;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SymptomRepository extends JpaRepository<Symptom, String> {
    List<Symptom> findByCategoryId(String categoryId);
}
