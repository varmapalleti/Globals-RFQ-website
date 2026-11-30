package com.globalrfq.identity.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import com.globalrfq.identity.role.entity.RoleName;

public record LoginRequest(
        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email address")
        @Size(max = 190)
        String officialEmail,

        @NotBlank(message = "Password is required")
        @Size(max = 128, message = "Password is too long")
        String password,

        @NotNull(message = "Select a role to continue")
        RoleName activeRole
) {}
