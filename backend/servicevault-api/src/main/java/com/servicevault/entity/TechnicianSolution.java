
package com.servicevault.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "technician_solutions")
public class TechnicianSolution {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "case_id")
    private ServiceCase serviceCase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cause_id", nullable = false)
    private Cause cause;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "technician_id")
    private User technician;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String solution;

    @Column(columnDefinition = "TEXT")
    private String partsUsed;

    @Column(nullable = false, length = 30)
    private String verificationStatus = "PENDING";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewer_id")
    private User reviewer;

    @Column(length = 100)
    private String author;

    private int upvotes;

    private int successfulResolutions;

    private boolean verified;

    @Column(length = 100)
    private String equipmentCategory;

    @Column(name = "category_id", length = 64)
    private String categoryId = "hvac";

    @Column(columnDefinition = "TEXT")
    private String technicianNotes;

    @Column(length = 30)
    private String status;

    @Column(columnDefinition = "TEXT")
    private String reviewNote;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime reviewedAt;

    public TechnicianSolution() {
    }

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

    public ServiceCase getServiceCase() { return serviceCase; }
    public void setServiceCase(ServiceCase serviceCase) {
        this.serviceCase = serviceCase;
    }

    public Cause getCause() { return cause; }
    public void setCause(Cause cause) { this.cause = cause; }

    public User getTechnician() { return technician; }
    public void setTechnician(User technician) {
        this.technician = technician;
    }

    public String getSolution() { return solution; }
    public void setSolution(String solution) {
        this.solution = solution;
    }

    public String getPartsUsed() { return partsUsed; }
    public void setPartsUsed(String partsUsed) {
        this.partsUsed = partsUsed;
    }

    public String getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(String verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public User getReviewer() { return reviewer; }
    public void setReviewer(User reviewer) {
        this.reviewer = reviewer;
    }

    public String getAuthor() { return author; }
    public void setAuthor(String author) { this.author = author; }

    public int getUpvotes() { return upvotes; }
    public void setUpvotes(int upvotes) { this.upvotes = upvotes; }

    public int getSuccessfulResolutions() {
        return successfulResolutions;
    }
    public void setSuccessfulResolutions(int successfulResolutions) {
        this.successfulResolutions = successfulResolutions;
    }

    public boolean isVerified() { return verified; }
    public void setVerified(boolean verified) {
        this.verified = verified;
    }

    public String getEquipmentCategory() {
        return equipmentCategory;
    }
    public void setEquipmentCategory(String equipmentCategory) {
        this.equipmentCategory = equipmentCategory;
    }

    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }

    public String getTechnicianNotes() {
        return technicianNotes;
    }
    public void setTechnicianNotes(String technicianNotes) {
        this.technicianNotes = technicianNotes;
    }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) {
        this.reviewNote = reviewNote;
    }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) {
        this.reviewedAt = reviewedAt;
    }
}
