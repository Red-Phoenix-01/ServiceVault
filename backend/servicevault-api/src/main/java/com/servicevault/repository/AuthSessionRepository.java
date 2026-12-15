package com.servicevault.repository;

import com.servicevault.entity.AuthSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface AuthSessionRepository extends JpaRepository<AuthSession, String> {

    @Query("""
        SELECT s
        FROM AuthSession s
        JOIN FETCH s.user
        WHERE s.id = :sessionId
          AND s.revoked = false
          AND s.expiresAt > :now
          AND s.user.active = true
    """)
    Optional<AuthSession> findActiveSession(
            @Param("sessionId") String sessionId,
            @Param("now") LocalDateTime now
    );
}
