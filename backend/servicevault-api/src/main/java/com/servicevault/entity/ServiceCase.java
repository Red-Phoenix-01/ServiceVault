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

    @Column(name = "case_number", unique = true, length = 30)
    private String caseNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id")
    private User customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_id")
    private Equipment equipment;

    @Column(name = "category_id", nullable = false, length = 64)
    private String categoryId = "hvac";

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

    @Column(name = "custom_symptoms_json", columnDefinition = "TEXT")
    private String customSymptomsJson;

    @Column(name = "ai_observations", columnDefinition = "TEXT")
    private String aiObservations;

    @Column(nullable = false, length = 30)
    private String priority = "MEDIUM";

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

    @Column(name = "parts_used", columnDefinition = "TEXT")
    private String partsUsed;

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

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by_id")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public ServiceCase() {}

    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
        if (caseNumber == null) {
            caseNumber = "SV-" + id.substring(0, 6).toUpperCase();
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCaseNumber() { return caseNumber; }
    public void setCaseNumber(String caseNumber) { this.caseNumber = caseNumber; }

    public User getCustomer() { return customer; }
    public void setCustomer(User customer) { this.customer = customer; }

    public Equipment getEquipment() { return equipment; }
    public void setEquipment(Equipment equipment) { this.equipment = equipment; }

    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }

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

    public String getCustomSymptomsJson() { return customSymptomsJson; }
    public void setCustomSymptomsJson(String customSymptomsJson) { this.customSymptomsJson = customSymptomsJson; }

    public String getAiObservations() { return aiObservations; }
    public void setAiObservations(String aiObservations) { this.aiObservations = aiObservations; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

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

    public String getPartsUsed() { return partsUsed; }
    public void setPartsUsed(String partsUsed) { this.partsUsed = partsUsed; }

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

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }

    public User getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(User reviewedBy) { this.reviewedBy = reviewedBy; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }

    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
