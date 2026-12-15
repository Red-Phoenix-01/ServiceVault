package com.servicevault;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ServiceVaultEndToEndTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("session_id").asText();
    }

    @Test
    void multiServiceCategoriesAndEquipmentOwnershipAreEnforced() throws Exception {
        String customerToken = login("customer@servicevault.com", "ServiceVault123!");

        // Categories include all 5 major multi-service domains
        MvcResult catRes = mockMvc.perform(get("/api/categories")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andReturn();
        String catJson = catRes.getResponse().getContentAsString();
        assertThat(catJson).contains("hvac", "home_appliances", "electrical", "industrial", "it_electronics");

        // Customer registers equipment
        MvcResult eqRes = mockMvc.perform(post("/api/equipment")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category_id": "industrial",
                                  "equipment_type": "Compressors",
                                  "brand": "Atlas Copco",
                                  "model": "GA-15",
                                  "serial_number": "AC-99123",
                                  "purchase_date": "2024-02-10",
                                  "installation_date": "2024-03-01",
                                  "warranty_info": "2 years industrial",
                                  "location": "Workshop Bay 2"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.equipment.category_id").value("industrial"))
                .andExpect(jsonPath("$.equipment.purchase_date").value("2024-02-10"))
                .andReturn();

        String eqId = objectMapper.readTree(eqRes.getResponse().getContentAsString())
                .get("equipment").get("id").asText();

        // Second customer cannot access first customer's equipment
        MvcResult cust2Reg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Other Owner\",\"email\":\"other@example.com\",\"password\":\"Password123!\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String cust2Token = objectMapper.readTree(cust2Reg.getResponse().getContentAsString())
                .get("session_id").asText();

        mockMvc.perform(get("/api/equipment/" + eqId)
                        .header("Authorization", "Bearer " + cust2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/equipment/" + eqId)
                        .header("Authorization", "Bearer " + cust2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"location\":\"Hacked\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void completeCustomerToTechnicianToSeniorWorkflowWorksEndToEnd() throws Exception {
        // 1. Customer registers
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Priya Verma\",\"email\":\"priya.e2e@example.com\",\"password\":\"StrongPass123!\",\"phone\":\"9876543210\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("customer"))
                .andReturn();
        String customerToken = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .get("session_id").asText();

        // 2. Customer registers equipment
        MvcResult eqRes = mockMvc.perform(post("/api/equipment")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category_id": "hvac",
                                  "equipment_type": "Split AC",
                                  "brand": "Daikin",
                                  "model": "FTKM50",
                                  "serial_number": "DK-5501",
                                  "location": "Master Bedroom"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String equipmentId = objectMapper.readTree(eqRes.getResponse().getContentAsString())
                .get("equipment").get("id").asText();

        // 3. Customer creates service request
        MvcResult reqRes = mockMvc.perform(post("/api/cases/request")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "equipment_id": "%s",
                                  "priority": "HIGH",
                                  "problem_description": "Split AC starts normally but cooling drops after 10 minutes, compressor stops, outdoor unit becomes very hot."
                                }
                                """.formatted(equipmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.case.status").value("OPEN"))
                .andExpect(jsonPath("$.case.priority").value("HIGH"))
                .andReturn();

        String caseId = objectMapper.readTree(reqRes.getResponse().getContentAsString())
                .get("case").get("id").asText();

        // Arbitrary status jump OPEN -> RESOLVED must fail
        String managerToken = login("manager@servicevault.com", "ServiceVault123!");
        mockMvc.perform(patch("/api/cases/" + caseId + "/status")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isBadRequest());

        // 4. Manager assigns technician (user_tech)
        mockMvc.perform(post("/api/cases/" + caseId + "/assign")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"technician_id\":\"user_tech\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.case.technician").value("tech@servicevault.com"));

        // 5. Technician examines, runs diagnosis, logs finding & repair, submits resolution
        String techToken = login("tech@servicevault.com", "ServiceVault123!");

        mockMvc.perform(post("/api/diagnosis/extract")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category_id\":\"hvac\",\"equipment_type\":\"Split AC\",\"brand\":\"Daikin\",\"model\":\"FTKM50\",\"description\":\"Cooling decreases after 10 minutes and compressor stops while outdoor unit becomes very hot.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.symptoms").isNotEmpty());

        mockMvc.perform(post("/api/diagnosis/rank")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category_id\":\"hvac\",\"equipment_type\":\"Split AC\",\"brand\":\"Daikin\",\"model\":\"FTKM50\",\"symptoms\":[\"reduced-cooling\",\"compressor-stops\",\"outdoor-overheating\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommended.cause_id").isNotEmpty());

        mockMvc.perform(post("/api/cases/" + caseId + "/findings")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"finding\":\"Measured run capacitor below tolerance at 19uF\",\"severity\":\"WARNING\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.case.status").value("IN_PROGRESS"));

        mockMvc.perform(post("/api/cases/" + caseId + "/repairs")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action_taken\":\"Replaced 35uF run capacitor and cleaned condenser coil\",\"parts_replaced\":\"35uF Capacitor\",\"duration_minutes\":35}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/cases/" + caseId + "/resolve")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cause_id\":\"capacitor-degradation\",\"actual_diagnosis\":\"Capacitor degradation\",\"repair_performed\":\"Replaced dual run capacitor and verified compressor amp draw\",\"parts_used\":\"35uF Capacitor\",\"outcome\":\"resolved\",\"resolution_minutes\":35}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.status").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.knowledge_added").value(true));

        // 6. Senior Technician reviews and approves resolution
        String seniorToken = login("senior@servicevault.com", "ServiceVault123!");
        mockMvc.perform(get("/api/reviews")
                        .header("Authorization", "Bearer " + seniorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pending_cases").isNotEmpty());

        mockMvc.perform(post("/api/cases/" + caseId + "/review")
                        .header("Authorization", "Bearer " + seniorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"approve\",\"note\":\"Verified amp draw and thermal drop.\",\"publish_to_kb\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.status").value("RESOLVED"));

        // 7. Customer views updated result, notifications, and closes resolved case
        mockMvc.perform(get("/api/cases/" + caseId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.status").value("RESOLVED"))
                .andExpect(jsonPath("$.case.actual_diagnosis").value("Capacitor degradation"))
                .andExpect(jsonPath("$.case.history").isNotEmpty());

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isNotEmpty());

        mockMvc.perform(patch("/api/cases/" + caseId + "/status")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.status").value("CLOSED"));
    }

    @Test
    void quickFieldCaseCaptureSupportsSeniorAndUnresolvedOutcome() throws Exception {
        String seniorToken = login("senior@servicevault.com", "ServiceVault123!");

        mockMvc.perform(post("/api/cases")
                        .header("Authorization", "Bearer " + seniorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category_id": "hvac",
                                  "equipment_type": "Split AC",
                                  "brand": "LG",
                                  "model": "LS-Q18",
                                  "description": "Cooling drops after 10 minutes.",
                                  "symptoms": ["reduced-cooling"],
                                  "cause_id": "condenser-airflow",
                                  "actual_diagnosis": "Condenser airflow restriction",
                                  "repair_performed": "Cleared coil debris and restored fan clearance",
                                  "outcome": "unresolved",
                                  "resolution_minutes": 20,
                                  "check_results": [{"check_id": "condenser-cleanliness", "checked": "true", "result": "Partially cleared"}]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.case.outcome").value("unresolved"))
                .andExpect(jsonPath("$.knowledge_added").value(false));
    }

    @Test
    void assistantFallbackAndKnowledgeSearchAndDashboardsWork() throws Exception {
        String customerToken = login("customer@servicevault.com", "ServiceVault123!");
        String techToken = login("tech@servicevault.com", "ServiceVault123!");
        String managerToken = login("manager@servicevault.com", "ServiceVault123!");

        // AI Assistant conversation with electrical safety warning + deterministic fallback
        MvcResult convRes = mockMvc.perform(post("/api/assistant/conversations")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category_id\":\"electrical\",\"initial_message\":\"Main electrical panel breaker trips when load starts.\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.messages[1].provider_mode").value("rule_kb_fallback"))
                .andExpect(jsonPath("$.messages[1].structured.safety_notice").isNotEmpty())
                .andReturn();

        String convId = objectMapper.readTree(convRes.getResponse().getContentAsString())
                .get("conversation").get("id").asText();

        // Another user cannot read customer's conversation
        mockMvc.perform(get("/api/assistant/conversations/" + convId + "/messages")
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isForbidden());

        // Knowledge search filters by query & category
        mockMvc.perform(get("/api/knowledge?category_id=hvac&q=capacitor")
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.articles").isArray())
                .andExpect(jsonPath("$.solutions").isNotEmpty());

        // Role dashboards & manager analytics
        mockMvc.perform(get("/api/dashboard").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("customer"));
        mockMvc.perform(get("/api/dashboard").header("Authorization", "Bearer " + techToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("technician"));
        mockMvc.perform(get("/api/analytics").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status_breakdown").exists())
                .andExpect(jsonPath("$.technician_workload").isArray());
    }
}
