
package com.servicevault.repository;

import com.servicevault.entity.DiagnosticCheck;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagnosticCheckRepository
        extends JpaRepository<DiagnosticCheck, String> {
}
