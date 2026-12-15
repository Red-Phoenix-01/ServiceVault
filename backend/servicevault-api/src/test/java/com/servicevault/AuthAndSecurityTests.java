package com.servicevault;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndSecurityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void customerRegistrationIgnoresRoleEscalationAndPreventsDuplicates() throws Exception {
        String payload = """
                {
                  "name": "Test Customer",
                  "email": "newcustomer@example.com",
                  "password": "Password123!",
                  "role": "manager"
                }
                """;

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("customer"))
                .andExpect(jsonPath("$.session_id").isNotEmpty())
                .andReturn();

        JsonNode json = objectMapper.readTree(regResult.getResponse().getContentAsString());
        assertThat(json.get("user").has("password_hash")).isFalse();
        assertThat(json.get("user").has("passwordHash")).isFalse();

        // Duplicate registration fails with 409
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());
    }

    @Test
    void loginSessionPersistenceAndLogoutRevocationWork() throws Exception {
        String loginBody = """
                {"email":"tech@servicevault.com","password":"ServiceVault123!"}
                """;

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("technician"))
                .andReturn();

        String sessionId = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("session_id").asText();

        // Protected endpoint succeeds with active session
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + sessionId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("tech@servicevault.com"));

        // Manager analytics blocked for technician (403)
        mockMvc.perform(get("/api/analytics")
                        .header("Authorization", "Bearer " + sessionId))
                .andExpect(status().isForbidden());

        // Logout revokes session
        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + sessionId))
                .andExpect(status().isOk());

        // Subsequent request with revoked token returns 401
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + sessionId))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidLoginAndUnauthenticatedAccessAreRejected() throws Exception {
        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"tech@servicevault.com\",\"password\":\"wrongpass\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void managerCanInviteStaffAndInvitedUserCanActivate() throws Exception {
        MvcResult mgrLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"manager@servicevault.com\",\"password\":\"ServiceVault123!\"}"))
                .andExpect(status().isOk())
                .andReturn();

        String mgrToken = objectMapper.readTree(mgrLogin.getResponse().getContentAsString())
                .get("session_id").asText();

        MvcResult inviteResult = mockMvc.perform(post("/api/admin/invitations")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"invitedtech@servicevault.com\",\"name\":\"Kiran Patel\",\"role\":\"technician\",\"title\":\"HVAC Specialist\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        String inviteCode = objectMapper.readTree(inviteResult.getResponse().getContentAsString())
                .get("invitation").get("invite_code").asText();

        mockMvc.perform(post("/api/auth/accept-invite")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"invite_code\":\"" + inviteCode + "\",\"password\":\"StrongPass123!\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("technician"))
                .andExpect(jsonPath("$.user.email").value("invitedtech@servicevault.com"));
    }
}
