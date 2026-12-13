package com.servicevault.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "case_findings")
public class CaseFinding {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id", nullable = false)
    private ServiceCase serviceCase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    private User author;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String finding;

    @Column(length = 30)
    private String severity = "INFO";

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public CaseFinding() {}

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public ServiceCase getServiceCase() { return serviceCase; }
    public void setServiceCase(ServiceCase serviceCase) { this.serviceCase = serviceCase; }

    public User getAuthor() { return author; }
    public void setAuthor(User author) { this.author = author; }

    public String getFinding() { return finding; }
    public void setFinding(String finding) { this.finding = finding; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
