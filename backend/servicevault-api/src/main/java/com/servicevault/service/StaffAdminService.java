package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ConflictException;
import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.StaffInvitation;
import com.servicevault.entity.User;
import com.servicevault.repository.StaffInvitationRepository;
import com.servicevault.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class StaffAdminService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();

    private final UserRepository userRepository;
    private final StaffInvitationRepository invitationRepository;

    public StaffAdminService(
            UserRepository userRepository,
            StaffInvitationRepository invitationRepository) {
        this.userRepository = userRepository;
        this.invitationRepository = invitationRepository;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listUsers() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(AuthService::sanitizeUser)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listTechnicians() {
        return userRepository.findByRoleInOrderByNameAsc(
                        List.of(User.Role.TECHNICIAN, User.Role.SENIOR))
                .stream()
                .filter(User::isActive)
                .map(AuthService::sanitizeUser)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listInvitations() {
        return invitationRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::mapInvitation)
                .toList();
    }

    @Transactional
    public Map<String, Object> createInvitation(User manager, Map<String, String> payload) {
        String email = payload.get("email");
        String name = payload.get("name");
        String roleStr = payload.get("role");
        String title = payload.get("title");

        if (email == null || email.isBlank() || !email.contains("@")) {
            throw new IllegalArgumentException("Valid email is required.");
        }
        if (name == null || name.trim().length() < 2) {
            throw new IllegalArgumentException("Staff name is required.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("A user with this email already exists.");
        }

        User.Role role = parseStaffRole(roleStr);

        StaffInvitation invite = new StaffInvitation();
        invite.setEmail(normalizedEmail);
        invite.setName(name.trim());
        invite.setRole(role);
        invite.setTitle(title != null && !title.isBlank() ? title.trim() : null);
        invite.setInviteCode(generateCode());
        invite.setStatus("PENDING");
        invite.setInvitedBy(manager);
        invite.setExpiresAt(LocalDateTime.now().plusDays(7));

        StaffInvitation saved = invitationRepository.save(invite);
        return Map.of(
                "invitation", mapInvitation(saved),
                "message", "Staff invitation created."
        );
    }

    @Transactional
    public Map<String, Object> revokeInvitation(String id) {
        StaffInvitation invite = invitationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation not found."));
        invite.setStatus("REVOKED");
        return Map.of(
                "invitation", mapInvitation(invitationRepository.save(invite)),
                "message", "Invitation revoked."
        );
    }

    @Transactional
    public Map<String, Object> updateUserRoleOrStatus(
            User manager,
            String userId,
            Map<String, Object> payload) {

        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (payload.containsKey("role") && payload.get("role") instanceof String roleStr) {
            User.Role newRole = parseAnyRole(roleStr);
            if (target.getId().equals(manager.getId()) && newRole != User.Role.MANAGER) {
                throw new IllegalArgumentException("You cannot demote your own manager account.");
            }
            if (target.getRole() == User.Role.MANAGER && newRole != User.Role.MANAGER
                    && userRepository.countByRoleAndActiveTrue(User.Role.MANAGER) <= 1) {
                throw new IllegalArgumentException("At least one active manager must remain.");
            }
            target.setRole(newRole);
        }

        if (payload.containsKey("active") && payload.get("active") instanceof Boolean active) {
            if (target.getId().equals(manager.getId()) && !active) {
                throw new IllegalArgumentException("You cannot deactivate your own account.");
            }
            if (target.getRole() == User.Role.MANAGER && !active
                    && userRepository.countByRoleAndActiveTrue(User.Role.MANAGER) <= 1) {
                throw new IllegalArgumentException("At least one active manager must remain.");
            }
            target.setActive(active);
        }

        if (payload.containsKey("title") && payload.get("title") instanceof String title) {
            target.setTitle(title.trim());
        }

        User saved = userRepository.save(target);
        return Map.of("user", AuthService.sanitizeUser(saved), "message", "User updated.");
    }

    private User.Role parseStaffRole(String roleStr) {
        User.Role role = parseAnyRole(roleStr);
        if (role == User.Role.CUSTOMER) {
            throw new IllegalArgumentException("Staff invitations must assign technician, senior, or manager.");
        }
        return role;
    }

    private User.Role parseAnyRole(String roleStr) {
        if (roleStr == null || roleStr.isBlank()) {
            throw new IllegalArgumentException("Role is required.");
        }
        try {
            return User.Role.valueOf(roleStr.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Unsupported role: " + roleStr);
        }
    }

    private String generateCode() {
        StringBuilder sb = new StringBuilder("SV-");
        for (int i = 0; i < 8; i++) {
            sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        }
        return sb.toString();
    }

    private Map<String, Object> mapInvitation(StaffInvitation invite) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", invite.getId());
        item.put("email", invite.getEmail());
        item.put("name", invite.getName());
        item.put("role", invite.getRole().name().toLowerCase(Locale.ROOT));
        item.put("title", invite.getTitle());
        item.put("invite_code", invite.getInviteCode());
        item.put("status", invite.getStatus());
        item.put("expires_at", invite.getExpiresAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        item.put("created_at", invite.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        return item;
    }
}
