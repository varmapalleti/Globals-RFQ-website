package com.globalrfq.identity.auth.dto.response;

import com.globalrfq.identity.role.entity.RoleName;
import com.globalrfq.identity.user.dto.UserSummary;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        RoleName activeRole,
        UserSummary user
) {}
