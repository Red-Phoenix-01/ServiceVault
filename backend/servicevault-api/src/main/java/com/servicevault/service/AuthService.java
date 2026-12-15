package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ConflictException;
import com.servicevault.entity.AuthSession;
import com.servicevault.entity.StaffInvitation;
import com.servicevault.entity.User;
import com.servicevault.repository.AuthSessionRepository;
import com.servicevault.repository.StaffInvitationRepository;
import com.servicevault.repository.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final UserRepository userRepository;
    private final AuthSessionRepository authSessionRepository;
    private final StaffInvitationRepository invitationRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            UserRepository userRepository,
            AuthSessionRepository authSessionRepository,
            StaffInvitationRepository invitationRepository,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.authSessionRepository = authSessionRepository;
        this.invitationRepository = invitationRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Map<String, Object> registerCustomer(
            String name,
            String email,
            String password,
            String phone) {

        String cleanName = validateName(name);
        String normalizedEmail = validateEmail(email);
        validatePassword(password);

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException(
                    "An account with this email already exists."
            );
        }

        // Security invariant: self-registration ALWAYS creates CUSTOMER only.
        User user = new User();
        user.setName(cleanName);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(User.Role.CUSTOMER);
        user.setTitle("Equipment Owner");
        user.setPhone(phone != null && !phone.isBlank() ? phone.trim() : null);
        user.setActive(true);

        User saved = userRepository.save(user);
        return createSessionResponse(saved);
    }

    @Transactional
    public Map<String, Object> login(String email, String password) {
        if (email == null || email.isBlank()
                || password == null || password.isBlank()) {
            throw new IllegalArgumentException(
                    "Email and password are required."
            );
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        if (!user.isActive()) {
            throw new InvalidCredentialsException();
        }

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }

        return createSessionResponse(user);
    }

    @Transactional
    public Map<String, Object> acceptInvite(
            String inviteCode,
            String name,
            String password,
            String phone) {

        if (inviteCode == null || inviteCode.isBlank()) {
            throw new IllegalArgumentException("Invitation code is required.");
        }
        validatePassword(password);

        StaffInvitation invite = invitationRepository
                .findByInviteCode(inviteCode.trim())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid invitation code."
                ));

        if (!"PENDING".equalsIgnoreCase(invite.getStatus())) {
            throw new IllegalArgumentException(
                    "This invitation is no longer active."
            );
        }

        if (invite.getExpiresAt().isBefore(LocalDateTime.now())) {
            invite.setStatus("EXPIRED");
            invitationRepository.save(invite);
            throw new IllegalArgumentException(
                    "This invitation has expired."
            );
        }

        String normalizedEmail = invite.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException(
                    "An account with this invited email already exists."
            );
        }

        User user = new User();
        user.setName(name != null && !name.isBlank()
                ? validateName(name)
                : invite.getName());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(invite.getRole());
        user.setTitle(invite.getTitle() != null && !invite.getTitle().isBlank()
                ? invite.getTitle()
                : defaultTitleFor(invite.getRole()));
        user.setPhone(phone != null && !phone.isBlank() ? phone.trim() : null);
        user.setActive(true);

        User saved = userRepository.save(user);

        invite.setStatus("ACCEPTED");
        invite.setAcceptedAt(LocalDateTime.now());
        invitationRepository.save(invite);

        return createSessionResponse(saved);
    }

    @Transactional
    public void logout(String sessionId) {
        if (sessionId == null || sessionId.isBlank()) {
            return;
        }
        authSessionRepository.findById(sessionId.trim()).ifPresent(session -> {
            session.setRevoked(true);
            authSessionRepository.save(session);
        });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSessionUser(User user, String sessionId) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("user", sanitizeUser(user));
        if (sessionId != null) {
            authSessionRepository.findById(sessionId).ifPresent(session ->
                    result.put("expires_at", session.getExpiresAt()
                            .format(DateTimeFormatter.ISO_LOCAL_DATE_TIME))
            );
        }
        return result;
    }

    @Transactional
    public Map<String, Object> updateProfile(User user, Map<String, Object> payload) {
        if (payload.containsKey("name")) {
            Object rawName = payload.get("name");
            if (rawName instanceof String text) {
                user.setName(validateName(text));
            }
        }
        if (payload.containsKey("phone")) {
            Object rawPhone = payload.get("phone");
            user.setPhone(rawPhone instanceof String text && !text.isBlank()
                    ? text.trim() : null);
        }
        User saved = userRepository.save(user);
        return Map.of("user", sanitizeUser(saved), "message", "Profile updated.");
    }

    private Map<String, Object> createSessionResponse(User user) {
        String sessionId = UUID.randomUUID().toString();
        LocalDateTime expiresAt = LocalDateTime.now().plusHours(12);

        AuthSession session = new AuthSession(sessionId, user, expiresAt);
        authSessionRepository.save(session);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("user", sanitizeUser(user));
        response.put("session_id", sessionId);
        response.put("expires_at", expiresAt.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        return response;
    }

    public static Map<String, Object> sanitizeUser(User user) {
        Map<String, Object> userData = new LinkedHashMap<>();
        userData.put("id", user.getId());
        userData.put("name", user.getName());
        userData.put("email", user.getEmail());
        userData.put("role", user.getRole().name().toLowerCase(Locale.ROOT));
        userData.put("title", user.getTitle());
        userData.put("phone", user.getPhone());
        userData.put("active", user.isActive());
        userData.put("created_at", user.getCreatedAt() != null
                ? user.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : null);
        return userData;
    }

    private String validateName(String name) {
        if (name == null || name.trim().length() < 2) {
            throw new IllegalArgumentException("Full name must be at least 2 characters.");
        }
        if (name.trim().length() > 100) {
            throw new IllegalArgumentException("Full name cannot exceed 100 characters.");
        }
        return name.trim();
    }

    private String validateEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email address is required.");
        }
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }
        return normalized;
    }

    private void validatePassword(String password) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters long.");
        }
    }

    private String defaultTitleFor(User.Role role) {
        return switch (role) {
            case CUSTOMER -> "Equipment Owner";
            case TECHNICIAN -> "Field Technician";
            case SENIOR -> "Senior Technician";
            case MANAGER -> "Service Operations Manager";
        };
    }

    public static class InvalidCredentialsException extends RuntimeException {
        public InvalidCredentialsException() {
            super("Invalid email or password.");
        }
    }
}
