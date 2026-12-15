package com.servicevault.config;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import org.springframework.security.config.Customizer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

    private final SessionAuthenticationFilter sessionAuthenticationFilter;
    private final RateLimitingFilter rateLimitingFilter;
    private final String allowedOrigins;

    public SecurityConfig(
            SessionAuthenticationFilter sessionAuthenticationFilter,
            RateLimitingFilter rateLimitingFilter,
            @Value("${servicevault.cors.allowed-origins:http://localhost:8081,http://localhost:19006}") String allowedOrigins) {
        this.sessionAuthenticationFilter = sessionAuthenticationFilter;
        this.rateLimitingFilter = rateLimitingFilter;
        this.allowedOrigins = allowedOrigins;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();

        configuration.setAllowedOriginPatterns(origins.isEmpty() ? List.of("http://localhost:*") : origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        configuration.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }

    @Bean
    public FilterRegistrationBean<SessionAuthenticationFilter> sessionFilterRegistration(
            SessionAuthenticationFilter filter) {
        FilterRegistrationBean<SessionAuthenticationFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<RateLimitingFilter> rateLimitFilterRegistration(
            RateLimitingFilter filter) {
        FilterRegistrationBean<RateLimitingFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )
            .exceptionHandling(exception -> exception
                .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                .accessDeniedHandler((request, response, ex) -> {
                    response.setStatus(HttpStatus.FORBIDDEN.value());
                    response.setContentType("application/json");
                    response.getWriter().write("{\"detail\":\"Access denied for your role.\"}");
                })
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/", "/api/health").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register", "/api/auth/accept-invite").permitAll()

                // Admin & Manager endpoints
                .requestMatchers(HttpMethod.GET, "/api/admin/technicians").hasAnyRole("MANAGER", "SENIOR")
                .requestMatchers("/api/admin/**").hasRole("MANAGER")
                .requestMatchers(HttpMethod.GET, "/api/analytics/**").hasRole("MANAGER")

                // Senior review endpoints
                .requestMatchers("/api/reviews/**").hasAnyRole("SENIOR", "MANAGER")

                // Case lifecycle & diagnosis role controls
                .requestMatchers(HttpMethod.POST, "/api/cases").hasAnyRole("TECHNICIAN", "SENIOR", "MANAGER")
                .requestMatchers(HttpMethod.POST, "/api/cases/request").hasAnyRole("CUSTOMER", "MANAGER")
                .requestMatchers(HttpMethod.POST, "/api/cases/*/assign").hasRole("MANAGER")
                .requestMatchers(HttpMethod.POST, "/api/cases/*/resolve", "/api/cases/*/findings", "/api/cases/*/repairs").hasAnyRole("TECHNICIAN", "SENIOR", "MANAGER")
                .requestMatchers(HttpMethod.POST, "/api/cases/*/review").hasAnyRole("SENIOR", "MANAGER")
                .requestMatchers(HttpMethod.GET, "/api/diagnosis/symptoms").authenticated()
                .requestMatchers("/api/diagnosis/**").hasAnyRole("TECHNICIAN", "SENIOR", "MANAGER")

                // Knowledge article creation/review
                .requestMatchers(HttpMethod.POST, "/api/knowledge/articles").hasAnyRole("TECHNICIAN", "SENIOR", "MANAGER")
                .requestMatchers(HttpMethod.POST, "/api/knowledge/articles/*/review").hasAnyRole("SENIOR", "MANAGER")

                // Staff-only Equipment Passport & QR endpoints
                .requestMatchers("/api/equipment-passport/**").hasAnyRole("TECHNICIAN", "SENIOR", "MANAGER")

                .anyRequest().authenticated()
            )
            .httpBasic(basic -> basic.disable())
            .formLogin(form -> form.disable())
            .addFilterBefore(rateLimitingFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(sessionAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
