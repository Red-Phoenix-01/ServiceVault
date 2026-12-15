package com.servicevault.repository;

import com.servicevault.entity.Equipment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EquipmentRepository extends JpaRepository<Equipment, String> {
    List<Equipment> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<Equipment> findAllByOrderByCreatedAtDesc();
    Optional<Equipment> findByQrIdentity(String qrIdentity);
    boolean existsByQrIdentity(String qrIdentity);
    long countByOwnerId(String ownerId);
    long countByCategoryId(String categoryId);
}
