package com.projecthub.backend.service;

import com.projecthub.backend.dto.LoginRequest;
import com.projecthub.backend.dto.LoginResponse;

import com.projecthub.backend.model.User;
import com.projecthub.backend.repository.UserRepo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final long expirationMs;
    private final UserRepo userRepo;
    private final RefreshTokenService refreshTokenService;

    public AuthService(
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            @Value("${app.jwt.expiration-ms}") long expirationMs, UserRepo userRepo, RefreshTokenService refreshTokenService) {

        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.expirationMs = expirationMs;
        this.userRepo = userRepo;
        this.refreshTokenService = refreshTokenService;
    }

    public AuthLoginResult login(LoginRequest request) {

        // 1. Authenticate the submitted credentials
        Authentication authentication =
                authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                                request.getEmail(),
                                request.getPassword()
                        )
                );

        // 2. Get the authenticated user's email
        String email = authentication.getName();

        // 3. Generate the access JWT
        String accessToken = jwtService.generateToken(email);

        // 4. Retrieve the actual User entity
        User user = userRepo.findByEmail(email)
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found")
                );

        // 5. Generate and persist the refresh token
        String refreshToken =
                refreshTokenService.createRefreshToken(user);

        // 6. Create the normal login response
        LoginResponse loginResponse = new LoginResponse(
                accessToken,
                "Bearer",
                expirationMs / 1000
        );

        // 7. Return both tokens to the controller
        return new AuthLoginResult(loginResponse, refreshToken);
    }

    public AuthLoginResult refresh(String rawRefreshToken) {

        // 1. Check whether a refresh token was provided
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Refresh token is missing"
            );
        }

        // 2. Rotate the refresh token
        RefreshTokenService.RotationResult result =
                refreshTokenService.rotateRefreshToken(rawRefreshToken)
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.UNAUTHORIZED,
                                        "Invalid or expired refresh token"
                                )
                        );

        // 3. Generate a new access JWT
        String accessToken = jwtService.generateToken(result.email());

        // 4. Create the normal login response
        LoginResponse loginResponse = new LoginResponse(
                accessToken,
                "Bearer",
                expirationMs / 1000
        );

        // 5. Return the new access token and rotated refresh token
        return new AuthLoginResult(
                loginResponse,
                result.rawToken()
        );
    }

    public void logout(String rawRefreshToken) {
        refreshTokenService.revokeByRawToken(rawRefreshToken);
    }
}