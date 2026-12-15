package com.servicevault;

import com.servicevault.entity.Equipment;
import com.servicevault.repository.EquipmentRepository;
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
class EquipmentPassportTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private EquipmentRepository equipmentRepository;

    private String loginAs(String email) throws Exception {
        String body = String.format("{\"email\":\"%s\",\"password\":\"ServiceVault123!\"}", email);
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .get("session_id").asText();
    }

    @Test
    void existingEquipmentHasBackfilledOpaqueQrAndUpdatesPreserveIdentity() throws Exception {
        Equipment demoEq = equipmentRepository.findById("equip_demo_ac_01").orElseThrow();
        String originalQr = demoEq.getQrIdentity();

        assertThat(originalQr).isNotBlank();
        assertThat(originalQr).startsWith("SVP-");
        assertThat(originalQr).doesNotContain("equip_demo_ac_01");

        String managerToken = loginAs("manager@servicevault.com");

        // Update equipment location and verify QR identity does not change
        mockMvc.perform(patch("/api/equipment/equip_demo_ac_01")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"location\":\"Conference Wing A\"}"))
                .andExpect(status().isOk());

        Equipment updated = equipmentRepository.findById("equip_demo_ac_01").orElseThrow();
        assertThat(updated.getQrIdentity()).isEqualTo(originalQr);
    }

    @Test
    void newEquipmentGetsUniqueQrIdentityAndStaffCanLookupPassport() throws Exception {
        String customerToken = loginAs("customer@servicevault.com");
        String techToken = loginAs("tech@servicevault.com");
        String seniorToken = loginAs("senior@servicevault.com");

        MvcResult createRes1 = mockMvc.perform(post("/api/equipment")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category_id": "refrigeration",
                                  "equipment_type": "Double Door Refrigerator",
                                  "brand": "Samsung",
                                  "model": "RT34",
                                  "serial_number": "SAM-99812",
                                  "installation_date": "2025-01-10",
                                  "warranty_info": "10-year inverter warranty",
                                  "location": "Main Kitchen"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String eqId1 = objectMapper.readTree(createRes1.getResponse().getContentAsString())
                .get("equipment").get("id").asText();

        MvcResult createRes2 = mockMvc.perform(post("/api/equipment")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category_id": "hvac",
                                  "equipment_type": "Split AC",
                                  "brand": "Daikin",
                                  "model": "FTKM50",
                                  "serial_number": "DAI-55109"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String eqId2 = objectMapper.readTree(createRes2.getResponse().getContentAsString())
                .get("equipment").get("id").asText();

        Equipment eq1 = equipmentRepository.findById(eqId1).orElseThrow();
        Equipment eq2 = equipmentRepository.findById(eqId2).orElseThrow();
        assertThat(eq1.getQrIdentity()).isNotBlank().startsWith("SVP-");
        assertThat(eq2.getQrIdentity()).isNotBlank().startsWith("SVP-");
        assertThat(eq1.getQrIdentity()).isNotEqualTo(eq2.getQrIdentity());
        assertThat(eq1.getQrIdentity()).doesNotContain(eqId1);

        // Technician lookup by raw QR
        MvcResult lookupRes = mockMvc.perform(get("/api/equipment-passport/lookup")
                        .param("qr", eq1.getQrIdentity())
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passport.qr_identity").value(eq1.getQrIdentity()))
                .andExpect(jsonPath("$.passport.equipment.id").value(eqId1))
                .andExpect(jsonPath("$.passport.equipment.manufacturer").value("Samsung"))
                .andExpect(jsonPath("$.passport.equipment.serial_number").value("SAM-99812"))
                .andExpect(jsonPath("$.passport.equipment.location").value("Main Kitchen"))
                .andExpect(jsonPath("$.passport.equipment.status").value("OPERATIONAL"))
                .andReturn();

        JsonNode passportJson = objectMapper.readTree(lookupRes.getResponse().getContentAsString())
                .get("passport");
        assertThat(passportJson.get("equipment").has("customer_email")).isFalse();
        assertThat(passportJson.get("equipment").has("customer_phone")).isFalse();

        // Senior lookup via URI-wrapped QR payload
        mockMvc.perform(get("/api/equipment-passport/lookup")
                        .param("qr", "servicevault://passport/" + eq1.getQrIdentity())
                        .header("Authorization", "Bearer " + seniorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passport.equipment.id").value(eqId1));
    }

    @Test
    void customerIsForbiddenAndUnknownOrInvalidQrReturns404And400() throws Exception {
        Equipment demoEq = equipmentRepository.findById("equip_demo_ac_01").orElseThrow();
        String customerToken = loginAs("customer@servicevault.com");
        String techToken = loginAs("tech@servicevault.com");

        // Unauthenticated -> 401
        mockMvc.perform(get("/api/equipment-passport"))
                .andExpect(status().isUnauthorized());

        // Customer -> 403 on all passport endpoints
        mockMvc.perform(get("/api/equipment-passport")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/equipment-passport/lookup")
                        .param("qr", demoEq.getQrIdentity())
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/equipment-passport/equipment/equip_demo_ac_01")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/equipment-passport/equipment/equip_demo_ac_01/cases")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priority\":\"HIGH\",\"problem_description\":\"Cooling dropped suddenly\"}"))
                .andExpect(status().isForbidden());

        // Unknown valid-format QR -> 404
        mockMvc.perform(get("/api/equipment-passport/lookup/SVP-UNKNOWN0000000000000000")
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isNotFound());

        // Malformed / non-passport QR -> 400
        mockMvc.perform(get("/api/equipment-passport/lookup")
                        .param("qr", "https://example.com/not-a-passport")
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void passportCaseCreationHistoryFindingsRepairsAndAiContextWork() throws Exception {
        String techToken = loginAs("tech@servicevault.com");
        long initialEquipmentCount = equipmentRepository.count();

        // Validation enforced for short descriptions
        mockMvc.perform(post("/api/equipment-passport/equipment/equip_demo_ac_01/cases")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priority\":\"HIGH\",\"problem_description\":\"short\"}"))
                .andExpect(status().isBadRequest());

        // Create service case linked to existing equipment without creating duplicate equipment
        MvcResult createCaseRes = mockMvc.perform(post("/api/equipment-passport/equipment/equip_demo_ac_01/cases")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "priority": "HIGH",
                                  "problem_description": "Compressor shuts off after 10 minutes and outdoor unit overheats."
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.case.equipment_id").value("equip_demo_ac_01"))
                .andExpect(jsonPath("$.case.status").value("ASSIGNED"))
                .andReturn();

        assertThat(equipmentRepository.count()).isEqualTo(initialEquipmentCount);

        String caseId = objectMapper.readTree(createCaseRes.getResponse().getContentAsString())
                .get("case").get("id").asText();

        // Technician records a finding and repair action on the created case
        mockMvc.perform(post("/api/cases/" + caseId + "/findings")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"finding\":\"Run capacitor measured 19uF below 35uF spec\",\"severity\":\"WARNING\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/cases/" + caseId + "/repairs")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action_taken\":\"Replaced dual run capacitor\",\"parts_replaced\":\"35/5 MFD Capacitor\",\"duration_minutes\":25}"))
                .andExpect(status().isCreated());

        // Verify Equipment Passport returns complete service history with findings & repair actions
        mockMvc.perform(get("/api/equipment-passport/equipment/equip_demo_ac_01")
                        .header("Authorization", "Bearer " + techToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passport.equipment.status").value("UNDER_SERVICE"))
                .andExpect(jsonPath("$.passport.summary.total_cases").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.passport.service_history[0].id").value(caseId))
                .andExpect(jsonPath("$.passport.service_history[0].findings[0].finding").value("Run capacitor measured 19uF below 35uF spec"))
                .andExpect(jsonPath("$.passport.service_history[0].repair_actions[0].action_taken").value("Replaced dual run capacitor"));

        // Verify AI troubleshooting conversation with equipment context works
        mockMvc.perform(post("/api/assistant/conversations")
                        .header("Authorization", "Bearer " + techToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "equipment_id": "equip_demo_ac_01",
                                  "initial_message": "Outdoor unit is overheating after 10 minutes, what checks should I run?"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.conversation.equipment_id").value("equip_demo_ac_01"))
                .andExpect(jsonPath("$.messages[1].sender").value("assistant"));
    }
}
