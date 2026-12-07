
package com.servicevault.repository;

import com.servicevault.entity.Symptom;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SymptomRepository extends JpaRepository<Symptom, String> {
}
