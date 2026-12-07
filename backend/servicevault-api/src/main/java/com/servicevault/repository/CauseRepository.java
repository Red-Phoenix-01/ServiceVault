
package com.servicevault.repository;

import com.servicevault.entity.Cause;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CauseRepository extends JpaRepository<Cause, String> {
}
