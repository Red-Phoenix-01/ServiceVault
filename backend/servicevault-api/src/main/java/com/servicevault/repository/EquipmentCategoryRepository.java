package com.servicevault.repository;

import com.servicevault.entity.EquipmentCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EquipmentCategoryRepository extends JpaRepository<EquipmentCategory, String> {
    List<EquipmentCategory> findByActiveTrueOrderByDisplayOrderAsc();
}
