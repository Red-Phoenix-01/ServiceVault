package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AssistantService {

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final HistoricalCaseRepository historicalCaseRepository;
    private final ServiceCaseRepository serviceCaseRepository;
    private final SymptomRepository symptomRepository;
    private final EquipmentService equipmentService;
    private final CaseService caseService;
    private final DiagnosisService diagnosisService;
    private final DiagnosisRankingService rankingService;
    private final AiProviderService aiProviderService;
    private final ObjectMapper objectMapper;

    public AssistantService(
            ChatConversationRepository conversationRepository,
            ChatMessageRepository messageRepository,
            EquipmentCategoryRepository categoryRepository,
            KnowledgeArticleRepository articleRepository,
            HistoricalCaseRepository historicalCaseRepository,
            ServiceCaseRepository serviceCaseRepository,
            SymptomRepository symptomRepository,
            EquipmentService equipmentService,
            CaseService caseService,
            DiagnosisService diagnosisService,
            DiagnosisRankingService rankingService,
            AiProviderService aiProviderService,
            ObjectMapper objectMapper) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.categoryRepository = categoryRepository;
        this.articleRepository = articleRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.serviceCaseRepository = serviceCaseRepository;
        this.symptomRepository = symptomRepository;
        this.equipmentService = equipmentService;
        this.caseService = caseService;
        this.diagnosisService = diagnosisService;
        this.rankingService = rankingService;
        this.aiProviderService = aiProviderService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listConversations(User currentUser) {
        return conversationRepository.findByUserIdOrderByUpdatedAtDesc(currentUser.getId())
                .stream()
                .map(this::mapConversation)
                .toList();
    }

    @Transactional
    public Map<String, Object> createConversation(User currentUser, Map<String, Object> payload) {
        String equipmentId = optionalText(payload, "equipment_id");
        String linkedCaseId = optionalText(payload, "linked_case_id");
        if (linkedCaseId.isBlank()) {
            linkedCaseId = optionalText(payload, "case_id");
        }
        String categoryId = optionalText(payload, "category_id");
        String title = optionalText(payload, "title");
        String initialMessage = optionalText(payload, "initial_message");

        Equipment equipment = null;
        if (!equipmentId.isBlank()) {
            equipment = equipmentService.requireAuthorizedEquipment(currentUser, equipmentId);
            categoryId = equipment.getCategory().getId();
        }

        ServiceCase linkedCase = null;
        if (!linkedCaseId.isBlank()) {
            linkedCase = caseService.requireAuthorizedCase(currentUser, linkedCaseId);
            if (equipment == null) equipment = linkedCase.getEquipment();
            if (categoryId.isBlank()) categoryId = linkedCase.getCategoryId();
        }

        if (categoryId.isBlank()) {
            categoryId = "hvac";
        } else {
            categoryId = diagnosisService.resolveCategoryId(categoryId,
                    equipment != null ? equipment.getEquipmentType() : "");
        }

        if (title.isBlank()) {
            if (linkedCase != null) {
                title = "Case " + linkedCase.getCaseNumber() + " Support";
            } else if (equipment != null) {
                title = equipment.getBrand() + " " + equipment.getEquipmentType();
            } else if (!initialMessage.isBlank()) {
                title = initialMessage.length() > 48
                        ? initialMessage.substring(0, 45) + "..."
                        : initialMessage;
            } else {
                title = "ServiceVault Triage Session";
            }
        }

        ChatConversation conv = new ChatConversation();
        conv.setUser(currentUser);
        conv.setEquipment(equipment);
        conv.setCategoryId(categoryId);
        conv.setLinkedCase(linkedCase);
        conv.setTitle(title);
        ChatConversation saved = conversationRepository.save(conv);

        List<Map<String, Object>> messages = new ArrayList<>();
        if (!initialMessage.isBlank()) {
            Map<String, Object> msgRes = processUserMessage(currentUser, saved, initialMessage);
            messages.add((Map<String, Object>) msgRes.get("user_message"));
            messages.add((Map<String, Object>) msgRes.get("assistant_message"));
        }

        return Map.of(
                "conversation", mapConversation(saved),
                "messages", messages
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getMessages(User currentUser, String conversationId) {
        ChatConversation conv = requireAuthorizedConversation(currentUser, conversationId);
        List<Map<String, Object>> messages = messageRepository
                .findByConversationIdOrderByCreatedAtAsc(conv.getId())
                .stream()
                .map(this::mapMessage)
                .toList();
        return Map.of(
                "conversation", mapConversation(conv),
                "messages", messages
        );
    }

    @Transactional
    public Map<String, Object> sendMessage(User currentUser, String conversationId, Map<String, Object> payload) {
        ChatConversation conv = requireAuthorizedConversation(currentUser, conversationId);
        String content = optionalText(payload, "content");
        if (content.length() < 2) {
            throw new IllegalArgumentException("Message content cannot be empty.");
        }
        return processUserMessage(currentUser, conv, content);
    }

    @Transactional
    public Map<String, Object> createServiceRequestFromConversation(
            User currentUser,
            String conversationId,
            Map<String, Object> payload) {

        ChatConversation conv = requireAuthorizedConversation(currentUser, conversationId);
        if (conv.getLinkedCase() != null) {
            return Map.of(
                    "case", caseService.mapCase(conv.getLinkedCase(), true),
                    "conversation", mapConversation(conv),
                    "message", "Conversation is already linked to service case " + conv.getLinkedCase().getCaseNumber() + "."
            );
        }

        List<ChatMessage> history = messageRepository.findByConversationIdOrderByCreatedAtAsc(conv.getId());
        String userSummary = history.stream()
                .filter(m -> "user".equals(m.getSender()))
                .map(ChatMessage::getContent)
                .collect(Collectors.joining(" | "));

        String aiSummary = history.stream()
                .filter(m -> "assistant".equals(m.getSender()))
                .reduce((first, second) -> second)
                .map(ChatMessage::getContent)
                .orElse("");

        Map<String, Object> req = new LinkedHashMap<>();
        String eqId = optionalText(payload, "equipment_id");
        if (!eqId.isBlank()) {
            req.put("equipment_id", eqId);
        } else if (conv.getEquipment() != null) {
            req.put("equipment_id", conv.getEquipment().getId());
        }

        String catId = optionalText(payload, "category_id");
        req.put("category_id", !catId.isBlank() ? catId : conv.getCategoryId());
        if (payload.get("equipment_type") instanceof String et && !et.isBlank()) {
            req.put("equipment_type", et);
        } else if (conv.getEquipment() == null) {
            req.put("equipment_type", "General Equipment");
        }

        String desc = optionalText(payload, "problem_description");
        if (desc.isBlank()) desc = userSummary;
        if (desc.length() < 8) {
            desc = "AI Assistant escalated inquiry: " + conv.getTitle();
        }
        req.put("problem_description", desc);
        req.put("priority", optionalText(payload, "priority"));
        if (!aiSummary.isBlank()) {
            req.put("ai_observations", aiSummary);
        }

        Map<String, Object> created = caseService.createServiceRequest(currentUser, req);
        @SuppressWarnings("unchecked")
        Map<String, Object> caseMap = (Map<String, Object>) created.get("case");
        String caseId = String.valueOf(caseMap.get("id"));
        ServiceCase linked = serviceCaseRepository.findById(caseId).orElse(null);

        conv.setLinkedCase(linked);
        conv.setUpdatedAt(LocalDateTime.now());
        conversationRepository.save(conv);

        ChatMessage sys = new ChatMessage();
        sys.setConversation(conv);
        sys.setSender("system");
        sys.setContent("Service request " + caseMap.get("case_number") + " created from this troubleshooting session.");
        sys.setProviderMode("system");
        messageRepository.save(sys);

        return Map.of(
                "case", caseMap,
                "conversation", mapConversation(conv),
                "message", String.valueOf(created.get("message"))
        );
    }

    private Map<String, Object> processUserMessage(User currentUser, ChatConversation conv, String userContent) {
        ChatMessage userMsg = new ChatMessage();
        userMsg.setConversation(conv);
        userMsg.setSender("user");
        userMsg.setContent(userContent);
        ChatMessage savedUser = messageRepository.save(userMsg);

        AssistantContext ctx = buildContext(conv, userContent);
        AssistantOutput output = generateReply(conv, userContent, ctx);

        ChatMessage assistantMsg = new ChatMessage();
        assistantMsg.setConversation(conv);
        assistantMsg.setSender("assistant");
        assistantMsg.setContent(output.replyText());
        assistantMsg.setProviderMode(output.providerMode());
        assistantMsg.setStructuredJson(writeJsonSafe(output.structured()));
        ChatMessage savedAssistant = messageRepository.save(assistantMsg);

        conv.setUpdatedAt(LocalDateTime.now());
        conversationRepository.save(conv);

        return Map.of(
                "conversation", mapConversation(conv),
                "user_message", mapMessage(savedUser),
                "assistant_message", mapMessage(savedAssistant)
        );
    }

    private AssistantContext buildContext(ChatConversation conv, String userContent) {
        String categoryId = conv.getCategoryId() != null ? conv.getCategoryId() : "hvac";
        EquipmentCategory category = categoryRepository.findById(categoryId).orElse(null);

        // 1. Deterministic symptom detection
        List<Symptom> categorySymptoms = symptomRepository.findByCategoryId(categoryId);
        List<Map<String, Object>> detected = categorySymptoms.isEmpty()
                ? Collections.emptyList()
                : diagnosisService.extractDeterministic(userContent, categoryId, categorySymptoms);
        List<String> detectedIds = detected.stream()
                .map(m -> String.valueOf(m.get("id")))
                .filter(id -> !id.startsWith("manual-"))
                .toList();
        List<String> detectedLabels = detected.stream()
                .map(m -> String.valueOf(m.get("label")))
                .toList();

        // 2. Rule-based ranking (if canonical symptoms matched)
        List<String> ruleCauses = new ArrayList<>();
        List<String> ruleChecks = new ArrayList<>();
        if (!detectedIds.isEmpty()) {
            try {
                Map<String, Object> rankResult = rankingService.rank(
                        categoryId,
                        conv.getEquipment() != null ? conv.getEquipment().getEquipmentType() : "",
                        conv.getEquipment() != null ? conv.getEquipment().getBrand() : "",
                        conv.getEquipment() != null ? conv.getEquipment().getModel() : "",
                        detectedIds,
                        Collections.emptyList()
                );
                addRankedCause(rankResult.get("recommended"), ruleCauses, ruleChecks);
                if (rankResult.get("alternatives") instanceof List<?> alts) {
                    for (int i = 0; i < Math.min(2, alts.size()); i++) {
                        addRankedCause(alts.get(i), ruleCauses, ruleChecks);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        // 3. Knowledge base search
        List<String> tokens = extractKeywords(userContent);
        List<KnowledgeArticle> published = articleRepository.findByStatusOrderByCreatedAtDesc("PUBLISHED");
        List<Map<String, Object>> matchedArticles = published.stream()
                .filter(a -> categoryId.equalsIgnoreCase(a.getCategoryId()) || matchesTokens(tokens, a.getTitle(), a.getSummary()))
                .sorted(Comparator.comparingInt((KnowledgeArticle a) ->
                        (categoryId.equalsIgnoreCase(a.getCategoryId()) ? 3 : 0)
                                + countTokenHits(tokens, a.getTitle(), a.getSummary(), a.getDiagnosticProcedure(), a.getRepairSolution()))
                        .reversed())
                .limit(3)
                .map(a -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", a.getId());
                    m.put("title", a.getTitle());
                    m.put("summary", a.getSummary());
                    m.put("safety_warning", a.getSafetyWarning());
                    return m;
                }).toList();

        // 4. Similar historical cases + resolved service cases
        List<Map<String, Object>> matchedCases = new ArrayList<>();
        for (HistoricalCase hc : historicalCaseRepository.findByCategoryId(categoryId)) {
            int score = countTokenHits(tokens, hc.getDiagnosis(), hc.getResolution(), hc.getEquipmentType());
            if (!detectedIds.isEmpty() && hc.getSymptoms().stream().anyMatch(s -> detectedIds.contains(s.getId()))) {
                score += 3;
            }
            if (score > 0 || matchedCases.size() < 2) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", hc.getId());
                m.put("equipment_type", hc.getEquipmentType());
                m.put("diagnosis", hc.getDiagnosis());
                m.put("resolution", hc.getResolution());
                m.put("_score", score);
                matchedCases.add(m);
            }
        }
        for (ServiceCase sc : serviceCaseRepository.findByStatusOrderByCreatedAtDesc("RESOLVED")) {
            if (categoryId.equalsIgnoreCase(sc.getCategoryId()) && sc.getActualDiagnosis() != null) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", sc.getId());
                m.put("equipment_type", sc.getEquipmentType());
                m.put("diagnosis", sc.getActualDiagnosis());
                m.put("resolution", sc.getRepairPerformed());
                m.put("_score", 2 + countTokenHits(tokens, sc.getProblemDescription(), sc.getActualDiagnosis()));
                matchedCases.add(m);
            }
        }
        matchedCases.sort(Comparator.comparingInt((Map<String, Object> m) -> (Integer) m.get("_score")).reversed());
        List<Map<String, Object>> topCases = matchedCases.stream().limit(3).map(m -> {
            m.remove("_score");
            return m;
        }).toList();

        return new AssistantContext(category, detectedLabels, ruleCauses, ruleChecks, matchedArticles, topCases);
    }

    private AssistantOutput generateReply(ChatConversation conv, String userContent, AssistantContext ctx) {
        String categoryId = ctx.category() != null ? ctx.category().getId() : "other";
        String safetyNotice = buildSafetyNotice(categoryId, userContent);
        boolean limitedCoverage = ctx.category() == null || "TRIAGE_ONLY".equals(ctx.category().getDiagnosticCoverage());

        StringBuilder contextPrompt = new StringBuilder();
        contextPrompt.append("Category: ").append(ctx.category() != null ? ctx.category().getName() : categoryId)
                .append(" (coverage: ").append(ctx.category() != null ? ctx.category().getDiagnosticCoverage() : "TRIAGE_ONLY").append(")\n");
        if (conv.getEquipment() != null) {
            Equipment eq = conv.getEquipment();
            contextPrompt.append("Equipment: ").append(eq.getBrand()).append(" ").append(eq.getEquipmentType())
                    .append(eq.getModel() != null ? " Model " + eq.getModel() : "")
                    .append(eq.getLocation() != null ? " at " + eq.getLocation() : "").append("\n");
        }
        if (conv.getLinkedCase() != null) {
            ServiceCase sc = conv.getLinkedCase();
            contextPrompt.append("Linked Case ").append(sc.getCaseNumber())
                    .append(" [Status=").append(sc.getStatus())
                    .append(", Priority=").append(sc.getPriority()).append("]: ")
                    .append(sc.getProblemDescription()).append("\n");
            if (sc.getActualDiagnosis() != null) {
                contextPrompt.append("Recorded Diagnosis: ").append(sc.getActualDiagnosis()).append("\n");
            }
            if (sc.getRepairPerformed() != null) {
                contextPrompt.append("Repair Performed: ").append(sc.getRepairPerformed()).append("\n");
            }
        }
        if (!ctx.detectedSymptoms().isEmpty()) {
            contextPrompt.append("Detected Symptoms: ").append(String.join(", ", ctx.detectedSymptoms())).append("\n");
        }
        if (!ctx.ruleCauses().isEmpty()) {
            contextPrompt.append("Rule-based Candidate Causes: ").append(String.join("; ", ctx.ruleCauses())).append("\n");
        }
        if (!ctx.matchedArticles().isEmpty()) {
            contextPrompt.append("Knowledge Base Articles:\n");
            for (Map<String, Object> a : ctx.matchedArticles()) {
                contextPrompt.append("- ").append(a.get("title")).append(": ").append(a.get("summary")).append("\n");
            }
        }
        if (!ctx.matchedCases().isEmpty()) {
            contextPrompt.append("Similar Historical Cases:\n");
            for (Map<String, Object> c : ctx.matchedCases()) {
                contextPrompt.append("- ").append(c.get("equipment_type")).append(": ")
                        .append(c.get("diagnosis")).append(" -> ").append(c.get("resolution")).append("\n");
            }
        }

        List<ChatMessage> recent = messageRepository.findByConversationIdOrderByCreatedAtAsc(conv.getId());
        if (recent.size() > 1) {
            contextPrompt.append("Recent conversation:\n");
            int start = Math.max(0, recent.size() - 6);
            for (int i = start; i < recent.size() - 1; i++) {
                ChatMessage m = recent.get(i);
                contextPrompt.append(m.getSender()).append(": ").append(m.getContent()).append("\n");
            }
        }

        String systemInstruction = """
                You are ServiceVault AI Assistant, a cautious, practical maintenance and troubleshooting advisor.
                Rules:
                - Your output is advisory recommendations ONLY, never a confirmed diagnosis.
                - Never claim authority to change permissions, roles, case status, or approve repairs.
                - For electrical panels, high voltage, pressurized lines, refrigerant circuits, or industrial machinery, emphasize lock-out/tag-out and qualified technician escalation.
                - If diagnostic coverage is TRIAGE_ONLY or limited, clearly state that category-specific diagnostic data is limited and focus on safe intake questions.
                - Return valid JSON ONLY with keys:
                  "reply": string (clear concise explanation),
                  "possible_causes": string[] (2-4 likely possibilities, phrased cautiously),
                  "safe_checks": string[] (2-4 safe visual/non-invasive checks),
                  "follow_up_questions": string[] (2-3 details to collect before dispatching a technician),
                  "suggest_service_request": boolean
                """;

        String userPrompt = contextPrompt + "\nUser Question:\n" + userContent;

        Optional<AiProviderService.AiResult> aiResult = aiProviderService.generate(systemInstruction, userPrompt, true);
        if (aiResult.isPresent()) {
            try {
                JsonNode root = objectMapper.readTree(aiResult.get().content());
                String reply = root.path("reply").asText("").trim();
                if (!reply.isBlank()) {
                    Map<String, Object> structured = new LinkedHashMap<>();
                    structured.put("possible_causes", readStringArray(root.path("possible_causes"), ctx.ruleCauses()));
                    structured.put("safe_checks", readStringArray(root.path("safe_checks"), ctx.ruleChecks()));
                    structured.put("follow_up_questions", readStringArray(root.path("follow_up_questions"), defaultFollowUps(categoryId)));
                    structured.put("safety_notice", safetyNotice);
                    structured.put("matched_articles", ctx.matchedArticles());
                    structured.put("matched_cases", ctx.matchedCases());
                    structured.put("detected_symptoms", ctx.detectedSymptoms());
                    structured.put("suggest_service_request", root.path("suggest_service_request").asBoolean(true));
                    return new AssistantOutput(reply, aiResult.get().providerMode(), structured);
                }
            } catch (Exception ignored) {
                // Fall back to deterministic synthesis below
            }
        }

        // Deterministic fallback using rules, KB articles, and historical cases (never fabricates LLM output)
        return buildFallbackReply(conv, userContent, ctx, safetyNotice, limitedCoverage);
    }

    private AssistantOutput buildFallbackReply(
            ChatConversation conv,
            String userContent,
            AssistantContext ctx,
            String safetyNotice,
            boolean limitedCoverage) {

        String catName = ctx.category() != null ? ctx.category().getName() : "this equipment";
        StringBuilder reply = new StringBuilder();

        if (conv.getLinkedCase() != null && userContent.toLowerCase(Locale.ROOT).contains("summar")) {
            ServiceCase sc = conv.getLinkedCase();
            reply.append("Case ").append(sc.getCaseNumber()).append(" (").append(sc.getStatus()).append(", ")
                    .append(sc.getPriority()).append(" priority) for ").append(sc.getEquipmentType())
                    .append(": ").append(sc.getProblemDescription());
            if (sc.getActualDiagnosis() != null) {
                reply.append(" Confirmed finding: ").append(sc.getActualDiagnosis()).append(".");
            }
        } else if (limitedCoverage) {
            reply.append("Diagnostic rules for ").append(catName)
                    .append(" are limited to triage intake (AI provider unavailable/offline fallback). ")
                    .append("Based on your notes and knowledge base records, collect the observations below and escalate to a qualified technician.");
        } else if (!ctx.ruleCauses().isEmpty()) {
            reply.append("Using ServiceVault rules and knowledge base records for ").append(catName)
                    .append(" (offline deterministic fallback): top areas to check are ")
                    .append(String.join(", ", ctx.ruleCauses().stream().limit(2).toList()))
                    .append(". Treat these as starting points for field verification, not a final diagnosis.");
        } else {
            reply.append("Using ServiceVault knowledge base records for ").append(catName)
                    .append(" (offline deterministic fallback): review the safe inspection steps and gather pre-dispatch details below.");
        }

        List<String> causes = !ctx.ruleCauses().isEmpty()
                ? ctx.ruleCauses()
                : (!ctx.matchedArticles().isEmpty()
                    ? ctx.matchedArticles().stream().map(a -> String.valueOf(a.get("title"))).toList()
                    : List.of("Limited category diagnostic data — field technician inspection recommended"));

        List<String> checks = !ctx.ruleChecks().isEmpty()
                ? ctx.ruleChecks()
                : defaultSafeChecks(ctx.category() != null ? ctx.category().getId() : "other");

        Map<String, Object> structured = new LinkedHashMap<>();
        structured.put("possible_causes", causes);
        structured.put("safe_checks", checks);
        structured.put("follow_up_questions", defaultFollowUps(ctx.category() != null ? ctx.category().getId() : "other"));
        structured.put("safety_notice", safetyNotice);
        structured.put("matched_articles", ctx.matchedArticles());
        structured.put("matched_cases", ctx.matchedCases());
        structured.put("detected_symptoms", ctx.detectedSymptoms());
        structured.put("suggest_service_request", true);

        return new AssistantOutput(reply.toString(), "rule_kb_fallback", structured);
    }

    private String buildSafetyNotice(String categoryId, String text) {
        String low = (categoryId + " " + text).toLowerCase(Locale.ROOT);
        if (low.contains("electrical") || low.contains("panel") || low.contains("transformer") || low.contains("wiring") || low.contains("spark")) {
            return "SAFETY WARNING: High-voltage and electrical panel work carries shock and arc-flash hazards. Do not open energized enclosures; assign a certified electrician.";
        }
        if (low.contains("industrial") || low.contains("compressor") || low.contains("generator") || low.contains("hydraulic") || low.contains("pump")) {
            return "SAFETY WARNING: Apply Lock-Out/Tag-Out (LOTO) and depressurize hydraulic, pneumatic, or fuel lines before servicing industrial equipment.";
        }
        if (low.contains("hvac") || low.contains("refriger")) {
            return "SAFETY NOTICE: Disconnect mains power before inspecting fans or coils. Refrigerant circuit work must be performed by a licensed technician.";
        }
        return "ADVISORY: AI guidance is a recommendation only. Disconnect power before any visual inspection and consult a qualified technician for internal repairs.";
    }

    private List<String> defaultSafeChecks(String categoryId) {
        return switch (categoryId) {
            case "electrical" -> List.of(
                    "Note which breaker or protective device tripped without resetting repeatedly",
                    "Check for burning odor, heat, or unusual humming from a safe distance"
            );
            case "industrial" -> List.of(
                    "Record gauge pressure, temperature readout, and any fault indicator codes",
                    "Check intake filters and visible couplings for leaks while powered down"
            );
            case "it_electronics" -> List.of(
                    "Verify power adapter, outlet status, and link/activity LED indicators",
                    "Check patch cables or test with a known-good port before hardware replacement"
            );
            default -> List.of(
                    "Confirm mains power, circuit breaker state, and any displayed error code",
                    "Check for unusual noise, overheating, water leaks, or blocked vents/filters"
            );
        };
    }

    private List<String> defaultFollowUps(String categoryId) {
        return List.of(
                "When did the issue start and is it constant or intermittent?",
                "Are any error codes, warning lights, tripped breakers, or unusual sounds present?",
                "Confirm the exact equipment model, serial number, and site location for technician dispatch."
        );
    }

    private void addRankedCause(Object raw, List<String> causes, List<String> checks) {
        if (!(raw instanceof Map<?, ?> m)) return;
        Object name = m.get("name");
        if (name instanceof String s && !s.isBlank() && !causes.contains(s)) {
            causes.add(s);
        }
        if (m.get("checks") instanceof List<?> chkList) {
            for (Object item : chkList) {
                if (item instanceof Map<?, ?> cm && cm.get("name") instanceof String cn && !checks.contains(cn) && checks.size() < 4) {
                    checks.add(cn);
                }
            }
        }
    }

    private List<String> extractKeywords(String text) {
        return Arrays.stream(text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
                .filter(w -> w.length() >= 3)
                .distinct()
                .toList();
    }

    private boolean matchesTokens(List<String> tokens, String... fields) {
        return countTokenHits(tokens, fields) > 0;
    }

    private int countTokenHits(List<String> tokens, String... fields) {
        int hits = 0;
        String joined = Arrays.stream(fields)
                .filter(Objects::nonNull)
                .collect(Collectors.joining(" "))
                .toLowerCase(Locale.ROOT);
        for (String t : tokens) {
            if (joined.contains(t)) hits++;
        }
        return hits;
    }

    private List<String> readStringArray(JsonNode node, List<String> fallback) {
        if (!node.isArray() || node.isEmpty()) return fallback;
        List<String> list = new ArrayList<>();
        for (JsonNode n : node) {
            String v = n.asText("").trim();
            if (!v.isBlank()) list.add(v);
        }
        return list.isEmpty() ? fallback : list;
    }

    private ChatConversation requireAuthorizedConversation(User currentUser, String id) {
        ChatConversation conv = conversationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found."));
        if (!conv.getUser().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You do not have permission to access this conversation.");
        }
        return conv;
    }

    private Map<String, Object> mapConversation(ChatConversation c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("category_id", c.getCategoryId());
        m.put("equipment_id", c.getEquipment() != null ? c.getEquipment().getId() : null);
        m.put("equipment_label", c.getEquipment() != null
                ? c.getEquipment().getBrand() + " " + c.getEquipment().getEquipmentType() : null);
        m.put("linked_case_id", c.getLinkedCase() != null ? c.getLinkedCase().getId() : null);
        m.put("created_at", formatTs(c.getCreatedAt()));
        m.put("updated_at", formatTs(c.getUpdatedAt()));
        return m;
    }

    private Map<String, Object> mapMessage(ChatMessage msg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", msg.getId());
        m.put("sender", msg.getSender());
        m.put("content", msg.getContent());
        m.put("provider_mode", msg.getProviderMode());
        m.put("structured", parseStructured(msg.getStructuredJson()));
        m.put("created_at", formatTs(msg.getCreatedAt()));
        return m;
    }

    private Map<?, ?> parseStructured(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, Map.class);
        } catch (JacksonException e) {
            return null;
        }
    }

    private String writeJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JacksonException e) {
            return "{}";
        }
    }

    private String optionalText(Map<String, Object> payload, String key) {
        Object val = payload.get(key);
        return val instanceof String s ? s.trim() : "";
    }

    private String formatTs(LocalDateTime ts) {
        return ts != null ? ts.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null;
    }

    private record AssistantContext(
            EquipmentCategory category,
            List<String> detectedSymptoms,
            List<String> ruleCauses,
            List<String> ruleChecks,
            List<Map<String, Object>> matchedArticles,
            List<Map<String, Object>> matchedCases) {}

    private record AssistantOutput(
            String replyText,
            String providerMode,
            Map<String, Object> structured) {}
}
