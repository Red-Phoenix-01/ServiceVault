
package com.servicevault.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "service_cases")
public class ServiceCase {

    @Id
    @Column(length = 36)
    private String id;

    @Column(nullable = false, length = 100)
    private String equipmentType;

    @Column(length = 100)
    private String brand;

    @Column(length = 150)
    private String model;

    @Column(columnDefinition = "TEXT")
    private String problemDescription;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "case_symptoms",
        joinColumns = @JoinColumn(name = "case_id"),
        inverseJoinColumns = @JoinColumn(name = "symptom_id")
    )
    private Set<Symptom> symptoms = new HashSet<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "diagnosed_cause_id")
    private Cause diagnosedCause;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "technician_id")
    private User technician;

    @Column(columnDefinition = "TEXT")
    private String actualDiagnosis;

    @Column(columnDefinition = "TEXT")
    private String resolution;

    @Column(columnDefinition = "TEXT")
    private String repairPerformed;

    @Column(length = 30)
    private String outcome;

    private Integer resolutionMinutes;

    @Column(columnDefinition = "TEXT")
    private String checkResultsJson;

    private boolean successful;

    @Column(nullable = false, length = 30)
    private String status = "OPEN";

    @Column(nullable = false, length = 30)
    private String knowledgeStatus = "NOT_SUBMITTED";

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public ServiceCase() {}

    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getEquipmentType() { return equipmentType; }
    public void setEquipmentType(String equipmentType) { this.equipmentType = equipmentType; }

    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }

    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }

    public String getProblemDescription() { return problemDescription; }
    public void setProblemDescription(String problemDescription) { this.problemDescription = problemDescription; }

    public Set<Symptom> getSymptoms() { return symptoms; }
    public void setSymptoms(Set<Symptom> symptoms) { this.symptoms = symptoms; }

    public Cause getDiagnosedCause() { return diagnosedCause; }
    public void setDiagnosedCause(Cause diagnosedCause) { this.diagnosedCause = diagnosedCause; }

    public User getTechnician() { return technician; }
    public void setTechnician(User technician) { this.technician = technician; }

    public String getActualDiagnosis() { return actualDiagnosis; }
    public void setActualDiagnosis(String actualDiagnosis) { this.actualDiagnosis = actualDiagnosis; }

    public String getResolution() { return resolution; }
    public void setResolution(String resolution) { this.resolution = resolution; }

    public String getRepairPerformed() { return repairPerformed; }
    public void setRepairPerformed(String repairPerformed) { this.repairPerformed = repairPerformed; }

    public String getOutcome() { return outcome; }
    public void setOutcome(String outcome) { this.outcome = outcome; }

    public Integer getResolutionMinutes() { return resolutionMinutes; }
    public void setResolutionMinutes(Integer resolutionMinutes) { this.resolutionMinutes = resolutionMinutes; }

    public String getCheckResultsJson() { return checkResultsJson; }
    public void setCheckResultsJson(String checkResultsJson) { this.checkResultsJson = checkResultsJson; }

    public boolean isSuccessful() { return successful; }
    public void setSuccessful(boolean successful) { this.successful = successful; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getKnowledgeStatus() { return knowledgeStatus; }
    public void setKnowledgeStatus(String knowledgeStatus) { this.knowledgeStatus = knowledgeStatus; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
