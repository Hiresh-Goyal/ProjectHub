package com.projecthub.backend.service;

import com.projecthub.backend.dto.LoginResponse;

public record AuthLoginResult(
        LoginResponse loginResponse,
        String refreshToken
) {}