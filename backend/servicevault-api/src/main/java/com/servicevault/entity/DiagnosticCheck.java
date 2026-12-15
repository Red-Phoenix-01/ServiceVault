
package com.servicevault.entity;

import jakarta.persistence.*;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "diagnostic_checks")
public class DiagnosticCheck {

    @Id
    @Column(length = 100)
    private String id;

    @Column(name = "category_id", nullable = false, length = 64)
    private String categoryId = "hvac";

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 1000)
    private String prompt;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "cause_checks",
        joinColumns = @JoinColumn(name = "check_id"),
        inverseJoinColumns = @JoinColumn(name = "cause_id")
    )
    private Set<Cause> causes = new HashSet<>();

    public DiagnosticCheck() {
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public Set<Cause> getCauses() { return causes; }
    public void setCauses(Set<Cause> causes) {
        this.causes = causes;
    }
}
