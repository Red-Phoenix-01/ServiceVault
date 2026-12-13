
package com.servicevault.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "symptoms")
public class Symptom {

    @Id
    @Column(length = 100)
    private String id;

    @Column(name = "category_id", nullable = false, length = 64)
    private String categoryId = "hvac";

    @Column(nullable = false, length = 150)
    private String label;

    @Column(length = 500)
    private String description;

    @Column(name = "keywords_json", columnDefinition = "TEXT")
    private String keywordsJson;

    public Symptom() {
    }

    public Symptom(String id, String label, String description) {
        this.id = id;
        this.label = label;
        this.description = description;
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

    public String getKeywordsJson() {
        return keywordsJson;
    }

    public void setKeywordsJson(String keywordsJson) {
        this.keywordsJson = keywordsJson;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }
}
