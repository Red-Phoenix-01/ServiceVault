
package com.servicevault.config;

import com.servicevault.entity.AuthSession;
import com.servicevault.repository.AuthSessionRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Component
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    private final AuthSessionRepository authSessionRepository;

    public SessionAuthenticationFilter(
            AuthSessionRepository authSessionRepository) {
        this.authSessionRepository = authSessionRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String authorization = request.getHeader("Authorization");

        if (authorization != null
                && authorization.startsWith("Bearer ")) {

            String sessionId = authorization.substring(7).trim();

            if (!sessionId.isBlank()
                    && SecurityContextHolder.getContext()
                            .getAuthentication() == null) {

                Optional<AuthSession> sessionOptional =
                        authSessionRepository.findActiveSession(
                                sessionId,
                                LocalDateTime.now()
                        );

                if (sessionOptional.isPresent()) {

                    AuthSession session = sessionOptional.get();

                    boolean active =
                            !session.isRevoked()
                            && session.getExpiresAt() != null
                            && session.getExpiresAt()
                                    .isAfter(LocalDateTime.now());

                    if (active) {

                        String email = session.getUser().getEmail();
                        String role = session.getUser().getRole().name();

                        List<SimpleGrantedAuthority> authorities =
                                List.of(
                                        new SimpleGrantedAuthority(
                                                "ROLE_" + role
                                        )
                                );

                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(
                                        email,
                                        null,
                                        authorities
                                );

                        authentication.setDetails(
                                new WebAuthenticationDetailsSource()
                                        .buildDetails(request)
                        );

                        SecurityContextHolder.getContext()
                                .setAuthentication(authentication);
                    }
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
