package com.servicevault.repository;

import com.servicevault.entity.Equipment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EquipmentRepository extends JpaRepository<Equipment, String> {
    List<Equipment> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<Equipment> findAllByOrderByCreatedAtDesc();
    long countByOwnerId(String ownerId);
    long countByCategoryId(String categoryId);
}
