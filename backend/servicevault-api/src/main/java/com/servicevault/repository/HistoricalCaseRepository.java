
package com.servicevault.repository;

import com.servicevault.entity.HistoricalCase;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HistoricalCaseRepository
        extends JpaRepository<HistoricalCase, String> {
}
