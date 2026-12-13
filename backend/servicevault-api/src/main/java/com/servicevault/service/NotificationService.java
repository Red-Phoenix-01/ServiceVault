package com.servicevault.service;

import com.servicevault.config.GlobalExceptionHandler.ResourceNotFoundException;
import com.servicevault.entity.Notification;
import com.servicevault.entity.User;
import com.servicevault.repository.NotificationRepository;
import com.servicevault.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void notify(User user, String title, String message, String type, String referenceId) {
        if (user == null) return;
        Notification n = new Notification();
        n.setUser(user);
        n.setTitle(title);
        n.setMessage(message);
        n.setType(type);
        n.setReferenceId(referenceId);
        n.setRead(false);
        notificationRepository.save(n);
    }

    @Transactional
    public void notifyRole(User.Role role, String title, String message, String type, String referenceId) {
        for (User recipient : userRepository.findByRoleAndActiveTrue(role)) {
            notify(recipient, title, message, type, referenceId);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listForUser(User user) {
        List<Map<String, Object>> items = notificationRepository
                .findTop20ByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(n -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", n.getId());
                    m.put("title", n.getTitle());
                    m.put("message", n.getMessage());
                    m.put("type", n.getType());
                    m.put("reference_id", n.getReferenceId());
                    m.put("read", n.isRead());
                    m.put("created_at", n.getCreatedAt() != null
                            ? n.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
                    return m;
                }).toList();

        long unread = notificationRepository.countByUserIdAndReadFalse(user.getId());
        return Map.of("items", items, "unread_count", unread);
    }

    @Transactional
    public Map<String, Object> markRead(User user, String notificationId) {
        Notification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        if (!n.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("Cannot modify another user's notification.");
        }
        n.setRead(true);
        notificationRepository.save(n);
        return Map.of("message", "Notification marked as read.");
    }

    @Transactional
    public Map<String, Object> markAllRead(User user) {
        List<Notification> items = notificationRepository.findTop20ByUserIdOrderByCreatedAtDesc(user.getId());
        for (Notification n : items) {
            if (!n.isRead()) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        }
        return Map.of("message", "All notifications marked as read.");
    }
}
