package com.servicevault.repository;

import com.servicevault.entity.Cause;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CauseRepository extends JpaRepository<Cause, String> {
    List<Cause> findByCategoryId(String categoryId);
}
