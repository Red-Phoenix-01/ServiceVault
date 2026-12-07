
package com.servicevault.service;

import com.servicevault.entity.AuthSession;
import com.servicevault.entity.User;
import com.servicevault.repository.AuthSessionRepository;
import com.servicevault.repository.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AuthSessionRepository authSessionRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            UserRepository userRepository,
            AuthSessionRepository authSessionRepository,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.authSessionRepository = authSessionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Map<String, Object> login(
            String email,
            String password) {

        if (email == null || email.isBlank()
                || password == null || password.isBlank()) {

            throw new IllegalArgumentException(
                    "Email and password are required."
            );
        }

        String normalizedEmail =
                email.trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        if (!passwordEncoder.matches(
                password,
                user.getPasswordHash())) {

            throw new InvalidCredentialsException();
        }

        // Generate a real server-side session token
        String sessionId = UUID.randomUUID().toString();

        // Session expires after 12 hours
        LocalDateTime expiresAt =
                LocalDateTime.now().plusHours(12);

        AuthSession session = new AuthSession(
                sessionId,
                user,
                expiresAt
        );

        authSessionRepository.save(session);

        Map<String, Object> userData =
                new LinkedHashMap<>();

        userData.put("id", user.getId());
        userData.put("name", user.getName());
        userData.put("email", user.getEmail());

        userData.put(
                "role",
                user.getRole().name().toLowerCase(Locale.ROOT)
        );

        userData.put("title", user.getTitle());

        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put("user", userData);
        response.put("session_id", sessionId);

        return response;
    }

    public static class InvalidCredentialsException
            extends RuntimeException {

        public InvalidCredentialsException() {
            super("Invalid email or password.");
        }
    }
}
