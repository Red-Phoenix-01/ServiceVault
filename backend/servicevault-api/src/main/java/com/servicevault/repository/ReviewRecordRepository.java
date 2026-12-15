package com.servicevault.repository;

import com.servicevault.entity.ReviewRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReviewRecordRepository extends JpaRepository<ReviewRecord, String> {
    List<ReviewRecord> findByTargetTypeAndTargetIdOrderByCreatedAtDesc(String targetType, String targetId);
}
