package com.servicevault.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "equipment_categories")
public class EquipmentCategory {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 64)
    private String icon;

    @Column(name = "diagnostic_coverage", nullable = false, length = 40)
    private String diagnosticCoverage = "GUIDED_AI_ASSISTED";

    @Column(name = "coverage_note", columnDefinition = "TEXT")
    private String coverageNote;

    @Column(name = "equipment_types_json", columnDefinition = "TEXT")
    private String equipmentTypesJson;

    @Column(name = "display_order", nullable = false)
    private int displayOrder = 0;

    @Column(nullable = false)
    private boolean active = true;

    public EquipmentCategory() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }

    public String getDiagnosticCoverage() { return diagnosticCoverage; }
    public void setDiagnosticCoverage(String diagnosticCoverage) { this.diagnosticCoverage = diagnosticCoverage; }

    public String getCoverageNote() { return coverageNote; }
    public void setCoverageNote(String coverageNote) { this.coverageNote = coverageNote; }

    public String getEquipmentTypesJson() { return equipmentTypesJson; }
    public void setEquipmentTypesJson(String equipmentTypesJson) { this.equipmentTypesJson = equipmentTypesJson; }

    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
