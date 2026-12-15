package com.servicevault.repository;

import com.servicevault.entity.KnowledgeArticle;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KnowledgeArticleRepository extends JpaRepository<KnowledgeArticle, String> {
    List<KnowledgeArticle> findByStatusOrderByCreatedAtDesc(String status);
    List<KnowledgeArticle> findByCategoryIdAndStatusOrderByCreatedAtDesc(String categoryId, String status);
    List<KnowledgeArticle> findAllByOrderByCreatedAtDesc();
}
