package com.projecthub.backend.controller;

import com.projecthub.backend.dto.LoginRequest;
import com.projecthub.backend.dto.LoginResponse;
import com.projecthub.backend.service.AuthLoginResult;
import com.projecthub.backend.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final long refreshTokenExpirationMs;
    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final Set<String> allowedOrigins;


    public AuthController(
            AuthService authService,
            @Value("${app.jwt.refresh-expiration-ms}")
            long refreshTokenExpirationMs,
            @Value("${app.cookie.secure:false}")
            boolean cookieSecure,
            @Value("${app.cookie.same-site:Lax}")
            String cookieSameSite,
            @Value("${FRONTEND_URL:http://localhost:5173}")
            String frontendUrl) {

        this.authService = authService;
        this.refreshTokenExpirationMs = refreshTokenExpirationMs;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
        this.allowedOrigins = Arrays.stream(frontendUrl.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest loginRequest,
            HttpServletRequest request) {

        // Check whether request came from an allowed frontend
        validateOrigin(request);

        AuthLoginResult result = authService.login(loginRequest);

        ResponseCookie refreshCookie =
                buildRefreshCookie(result.refreshToken());

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(result.loginResponse());
    }

    @PostMapping("/refresh")
    public ResponseEntity<LoginResponse> refresh(
            @CookieValue(name = "refreshToken", required = false)
            String refreshToken,
            HttpServletRequest request) {

        validateOrigin(request);

        AuthLoginResult result = authService.refresh(refreshToken);

        ResponseCookie refreshCookie =
                buildRefreshCookie(result.refreshToken());

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(result.loginResponse());
    }

    private ResponseCookie buildRefreshCookie(String rawToken) {
        return ResponseCookie
                .from("refreshToken", rawToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/api/v1/auth")
                .maxAge(Duration.ofMillis(refreshTokenExpirationMs))
                .build();
    }

    private void validateOrigin(HttpServletRequest request) {
        String origin = request.getHeader(HttpHeaders.ORIGIN);

        if (origin == null || !allowedOrigins.contains(origin)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Origin not allowed"
            );
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = "refreshToken", required = false) String refreshToken,
            HttpServletRequest request) {
        validateOrigin(request);
        authService.logout(refreshToken);   // calls refreshTokenService.revokeByRawToken
        ResponseCookie cleared = ResponseCookie.from("refreshToken", "")
                .httpOnly(true).secure(cookieSecure).sameSite(cookieSameSite)
                .path("/api/v1/auth").maxAge(0).build();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cleared.toString()).build();
    }
}