
package com.servicevault.entity;

import jakarta.persistence.*;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "causes")
public class Cause {

    @Id
    @Column(length = 100)
    private String id;

    @Column(name = "category_id", nullable = false, length = 64)
    private String categoryId = "hvac";

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 1000)
    private String description;

    @Column(length = 500)
    private String failurePattern;

    @Column(length = 200)
    private String compatibility;

    @Column(length = 50)
    private String confidence;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "cause_symptoms",
        joinColumns = @JoinColumn(name = "cause_id"),
        inverseJoinColumns = @JoinColumn(name = "symptom_id")
    )
    private Set<Symptom> symptoms = new HashSet<>();

    public Cause() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getCategoryId() {
        return categoryId;
    }

    public void setCategoryId(String categoryId) {
        this.categoryId = categoryId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getFailurePattern() {
        return failurePattern;
    }

    public String getCompatibility() {
    return compatibility;
    }

    public void setCompatibility(String compatibility) {
    this.compatibility = compatibility;
    }

    public void setFailurePattern(String failurePattern) {
        this.failurePattern = failurePattern;
    }

    public String getConfidence() {
        return confidence;
    }

    public void setConfidence(String confidence) {
        this.confidence = confidence;
    }

    public Set<Symptom> getSymptoms() {
        return symptoms;
    }

    public void setSymptoms(Set<Symptom> symptoms) {
        this.symptoms = symptoms;
    }
}
