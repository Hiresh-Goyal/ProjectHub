package com.projecthub.backend.service;

import com.projecthub.backend.model.RefreshToken;
import com.projecthub.backend.model.User;
import com.projecthub.backend.repository.RefreshTokenRepo;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
public class RefreshTokenService {

    private final RefreshTokenRepo refreshTokenRepo;
    private final long refreshTokenExpirationMs;
    public record RotationResult(String email, String rawToken) {}

    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenService(
            RefreshTokenRepo refreshTokenRepo,
            @Value("${app.jwt.refresh-expiration-ms}")
            long refreshTokenExpirationMs) {

        this.refreshTokenRepo = refreshTokenRepo;
        this.refreshTokenExpirationMs = refreshTokenExpirationMs;
    }

    @Transactional
    public String createRefreshToken(User user) {
        // Generate a secure random token
        String rawToken = generateRawToken();

        // Store only its hash
        String tokenHash = hashToken(rawToken);

        Instant now = Instant.now();

        RefreshToken refreshToken = new RefreshToken();

        refreshToken.setTokenHash(tokenHash);
        refreshToken.setFamilyId(UUID.randomUUID());
        refreshToken.setUser(user);
        refreshToken.setCreatedAt(now);

        refreshToken.setExpiresAt(
                now.plusMillis(refreshTokenExpirationMs)
        );

        refreshTokenRepo.save(refreshToken);

        // Return original token to the caller
        return rawToken;
    }

    private String hashToken(String rawToken) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    rawToken.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(
                    "SHA-256 algorithm unavailable", e
            );
        }
    }

    private String generateRawToken() {

        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(randomBytes);
    }

    private void revokeFamily(UUID familyId, Instant now) {

        List<RefreshToken> familyTokens =
                refreshTokenRepo.findAllByFamilyIdForUpdate(familyId);

        for (RefreshToken token : familyTokens) {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(now);
            }
        }
    }

    @Transactional
    public Optional<RotationResult> rotateRefreshToken(String rawToken) {

        String tokenHash = hashToken(rawToken);

        RefreshToken currentToken = refreshTokenRepo
                .findByTokenHashForUpdate(tokenHash)
                .orElse(null);

        if (currentToken == null) {
            return Optional.empty();
        }

        Instant now = Instant.now();

        // Token was previously used: possible token theft.
        if (currentToken.getRevokedAt() != null) {
            revokeFamily(currentToken.getFamilyId(), now);
            return Optional.empty();
        }

        // Token has expired.
        if (!currentToken.getExpiresAt().isAfter(now)) {
            revokeFamily(currentToken.getFamilyId(), now);
            return Optional.empty();
        }

        // Generate replacement token.
        String newRawToken = generateRawToken();
        String newTokenHash = hashToken(newRawToken);

        // Revoke the old token.
        currentToken.setRevokedAt(now);
        currentToken.setReplacedByTokenHash(newTokenHash);

        // Create replacement record.
        RefreshToken replacement = new RefreshToken();

        replacement.setTokenHash(newTokenHash);
        replacement.setFamilyId(currentToken.getFamilyId());
        replacement.setUser(currentToken.getUser());
        replacement.setCreatedAt(now);

        // Preserve the original family's absolute expiry.
        replacement.setExpiresAt(currentToken.getExpiresAt());

        refreshTokenRepo.save(replacement);

        return Optional.of(
                new RotationResult(
                        currentToken.getUser().getEmail(),
                        newRawToken
                )
        );
    }

    @Transactional
    public void revokeByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        refreshTokenRepo.findByTokenHashForUpdate(hashToken(rawToken))
                .ifPresent(t -> revokeFamily(t.getFamilyId(), Instant.now()));
    }

    @Transactional
    public void revokeAllForUser(Long userId) {
        refreshTokenRepo.revokeAllByUserId(userId, Instant.now());
    }

    @Transactional
    public void deleteAllForUser(Long userId) {
        refreshTokenRepo.deleteAllByUserId(userId);
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT6H")
    @Transactional
    public void purgeExpiredTokens() {
        int deleted = refreshTokenRepo.deleteByExpiresAtBefore(Instant.now());
        log.info("Purged {} expired refresh tokens", deleted);
    }
}