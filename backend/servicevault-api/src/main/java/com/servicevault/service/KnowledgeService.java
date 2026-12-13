package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class KnowledgeService {

    private final CauseRepository causeRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final ReviewRecordRepository reviewRecordRepository;
    private final NotificationService notificationService;

    public KnowledgeService(
            CauseRepository causeRepository,
            TechnicianSolutionRepository solutionRepository,
            KnowledgeArticleRepository articleRepository,
            EquipmentCategoryRepository categoryRepository,
            ReviewRecordRepository reviewRecordRepository,
            NotificationService notificationService) {
        this.causeRepository = causeRepository;
        this.solutionRepository = solutionRepository;
        this.articleRepository = articleRepository;
        this.categoryRepository = categoryRepository;
        this.reviewRecordRepository = reviewRecordRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getKnowledge(
            User currentUser,
            String categoryId,
            String query,
            String symptomFilter,
            boolean includePending) {

        String q = query != null ? query.trim().toLowerCase(Locale.ROOT) : "";
        String cat = categoryId != null ? categoryId.trim().toLowerCase(Locale.ROOT) : "";
        String sym = symptomFilter != null ? symptomFilter.trim().toLowerCase(Locale.ROOT) : "";

        boolean canSeePending = currentUser != null
                && (currentUser.getRole() == User.Role.SENIOR || currentUser.getRole() == User.Role.MANAGER);

        List<KnowledgeArticle> allArticles = (includePending && canSeePending)
                ? articleRepository.findAllByOrderByCreatedAtDesc()
                : articleRepository.findByStatusOrderByCreatedAtDesc("PUBLISHED");

        List<Map<String, Object>> articleItems = allArticles.stream()
                .filter(a -> cat.isBlank() || cat.equalsIgnoreCase(a.getCategoryId()))
                .filter(a -> sym.isBlank() || matchesArticleSymptom(a, sym))
                .filter(a -> q.isBlank() || matchesArticleQuery(a, q))
                .map(this::mapArticle)
                .toList();

        List<Cause> causes = cat.isBlank()
                ? causeRepository.findAll()
                : causeRepository.findByCategoryId(cat);

        List<Map<String, Object>> causeItems = causes.stream()
                .filter(c -> sym.isBlank() || c.getSymptoms().stream()
                        .anyMatch(s -> s.getId().equalsIgnoreCase(sym)
                                || s.getLabel().toLowerCase(Locale.ROOT).contains(sym)))
                .filter(c -> q.isBlank() || containsAny(q, c.getName(), c.getDescription(), c.getFailurePattern(), c.getCompatibility()))
                .map(this::mapCause)
                .toList();

        List<TechnicianSolution> solutions = solutionRepository.findAll().stream()
                .filter(s -> cat.isBlank() || cat.equalsIgnoreCase(s.getCategoryId())
                        || (s.getCause() != null && cat.equalsIgnoreCase(s.getCause().getCategoryId())))
                .filter(s -> q.isBlank() || containsAny(q, s.getSolution(), s.getTechnicianNotes(), s.getEquipmentCategory(),
                        s.getCause() != null ? s.getCause().getName() : null))
                .sorted(Comparator.comparingInt(TechnicianSolution::getSuccessfulResolutions).reversed())
                .toList();

        List<Map<String, Object>> solutionItems = solutions.stream()
                .map(this::mapSolution)
                .toList();

        long verifiedCount = solutions.stream().filter(TechnicianSolution::isVerified).count();
        long pendingCount = solutions.stream().filter(s -> "pending".equalsIgnoreCase(s.getStatus())).count();
        long pendingArticleCount = articleRepository.findByStatusOrderByCreatedAtDesc("PENDING_REVIEW").size();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("articles", articleItems);
        response.put("causes", causeItems);
        response.put("solutions", solutionItems);
        response.put("article_count", articleItems.size());
        response.put("verified_count", verifiedCount);
        response.put("pending_count", pendingCount);
        response.put("pending_article_count", pendingArticleCount);
        return response;
    }

    @Transactional
    public Map<String, Object> createArticle(User author, Map<String, Object> payload) {
        if (author.getRole() == User.Role.CUSTOMER) {
            throw new AccessDeniedException("Only staff members can contribute knowledge articles.");
        }
        String categoryId = requiredText(payload, "category_id").toLowerCase(Locale.ROOT);
        if (!categoryRepository.existsById(categoryId)) {
            throw new IllegalArgumentException("Invalid equipment category: " + categoryId);
        }
        String title = requiredText(payload, "title");
        String summary = requiredText(payload, "summary");

        KnowledgeArticle article = new KnowledgeArticle();
        article.setCategoryId(categoryId);
        article.setTitle(title);
        article.setSummary(summary);
        article.setDiagnosticProcedure(nonBlankOrNull(optionalText(payload, "diagnostic_procedure")));
        article.setRepairSolution(nonBlankOrNull(optionalText(payload, "repair_solution")));
        article.setSafetyWarning(nonBlankOrNull(optionalText(payload, "safety_warning")));
        article.setEquipmentType(nonBlankOrNull(optionalText(payload, "equipment_type")));
        article.setAuthor(author);

        String causeId = optionalText(payload, "cause_id");
        if (!causeId.isBlank()) {
            article.setCause(causeRepository.findById(causeId).orElse(null));
        }

        boolean autoPublish = author.getRole() == User.Role.SENIOR || author.getRole() == User.Role.MANAGER;
        article.setStatus(autoPublish ? "PUBLISHED" : "PENDING_REVIEW");
        if (autoPublish) {
            article.setApprovedBy(author);
        }

        KnowledgeArticle saved = articleRepository.save(article);

        if (!autoPublish) {
            notificationService.notifyRole(
                    User.Role.SENIOR,
                    "Knowledge Contribution Pending Review",
                    author.getName() + " submitted article: " + saved.getTitle(),
                    "KB_PENDING_REVIEW",
                    saved.getId()
            );
        }

        return Map.of(
                "article", mapArticle(saved),
                "message", autoPublish
                        ? "Knowledge article published."
                        : "Knowledge article submitted for Senior Technician review."
        );
    }

    @Transactional
    public Map<String, Object> reviewArticle(User reviewer, String articleId, Map<String, Object> payload) {
        if (reviewer.getRole() != User.Role.SENIOR && reviewer.getRole() != User.Role.MANAGER) {
            throw new AccessDeniedException("Only Senior Technicians or Managers can review knowledge articles.");
        }
        KnowledgeArticle article = articleRepository.findById(articleId)
                .orElseThrow(() -> new ResourceNotFoundException("Knowledge article not found."));

        String action = requiredText(payload, "action").toLowerCase(Locale.ROOT);
        String note = optionalText(payload, "note");
        boolean approve = Set.of("approve", "publish", "verify").contains(action);
        boolean reject = Set.of("reject", "request_changes").contains(action);
        if (!approve && !reject) {
            throw new IllegalArgumentException("Action must be approve or reject.");
        }

        article.setStatus(approve ? "PUBLISHED" : "REJECTED");
        article.setApprovedBy(reviewer);
        KnowledgeArticle saved = articleRepository.save(article);

        ReviewRecord rr = new ReviewRecord();
        rr.setTargetType("KNOWLEDGE_ARTICLE");
        rr.setTargetId(saved.getId());
        rr.setReviewer(reviewer);
        rr.setDecision(approve ? "PUBLISHED" : "REJECTED");
        rr.setNote(note);
        reviewRecordRepository.save(rr);

        if (saved.getAuthor() != null) {
            notificationService.notify(
                    saved.getAuthor(),
                    approve ? "Knowledge Article Published" : "Knowledge Article Returned",
                    saved.getTitle() + (note.isBlank() ? "" : " — " + note),
                    approve ? "KB_PUBLISHED" : "KB_REJECTED",
                    saved.getId()
            );
        }

        return Map.of(
                "article", mapArticle(saved),
                "message", approve ? "Article approved and published." : "Article rejected."
        );
    }

    public Map<String, Object> mapArticle(KnowledgeArticle a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("category_id", a.getCategoryId());
        m.put("category_name", categoryRepository.findById(a.getCategoryId())
                .map(EquipmentCategory::getName).orElse(a.getCategoryId()));
        m.put("title", a.getTitle());
        m.put("summary", a.getSummary());
        m.put("diagnostic_procedure", a.getDiagnosticProcedure());
        m.put("repair_solution", a.getRepairSolution());
        m.put("safety_warning", a.getSafetyWarning());
        m.put("equipment_type", a.getEquipmentType());
        m.put("cause_id", a.getCause() != null ? a.getCause().getId() : null);
        m.put("author_name", a.getAuthor() != null ? a.getAuthor().getName() : "ServiceVault Team");
        m.put("approved_by", a.getApprovedBy() != null ? a.getApprovedBy().getName() : null);
        m.put("status", a.getStatus());
        m.put("created_at", a.getCreatedAt() != null
                ? a.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
        return m;
    }

    private Map<String, Object> mapCause(Cause cause) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", cause.getId());
        item.put("category_id", cause.getCategoryId());
        item.put("name", cause.getName());
        item.put("description", cause.getDescription());
        item.put("failure_pattern", cause.getFailurePattern());
        item.put("compatibility", cause.getCompatibility());
        item.put("confidence", cause.getConfidence());
        item.put("symptoms", cause.getSymptoms().stream().map(symptom -> {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("id", symptom.getId());
            s.put("label", symptom.getLabel());
            return s;
        }).toList());
        return item;
    }

    private Map<String, Object> mapSolution(TechnicianSolution solution) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", solution.getId());
        item.put("description", solution.getSolution());
        item.put("cause_id", solution.getCause().getId());
        item.put("category_id", solution.getCategoryId());
        item.put("author", solution.getAuthor());
        item.put("upvotes", solution.getUpvotes());
        item.put("successful_resolutions", solution.getSuccessfulResolutions());
        item.put("verified", solution.isVerified());
        item.put("status", solution.getStatus());
        item.put("equipment_category", solution.getEquipmentCategory());
        item.put("technician_notes", solution.getTechnicianNotes());
        item.put("created_at", solution.getCreatedAt());
        item.put("case_id", solution.getServiceCase() != null ? solution.getServiceCase().getId() : null);
        return item;
    }

    private boolean matchesArticleQuery(KnowledgeArticle a, String q) {
        return containsAny(q, a.getTitle(), a.getSummary(), a.getDiagnosticProcedure(),
                a.getRepairSolution(), a.getEquipmentType());
    }

    private boolean matchesArticleSymptom(KnowledgeArticle a, String sym) {
        if (a.getCause() != null && a.getCause().getSymptoms().stream()
                .anyMatch(s -> s.getId().equalsIgnoreCase(sym) || s.getLabel().toLowerCase(Locale.ROOT).contains(sym))) {
            return true;
        }
        return containsAny(sym, a.getTitle(), a.getSummary(), a.getDiagnosticProcedure());
    }

    private boolean containsAny(String needle, String... fields) {
        for (String f : fields) {
            if (f != null && f.toLowerCase(Locale.ROOT).contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String requiredText(Map<String, Object> payload, String key) {
        Object val = payload.get(key);
        if (!(val instanceof String s) || s.isBlank()) {
            throw new IllegalArgumentException(key + " is required.");
        }
        return s.trim();
    }

    private String optionalText(Map<String, Object> payload, String key) {
        Object val = payload.get(key);
        return val instanceof String s ? s.trim() : "";
    }

    private String nonBlankOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
