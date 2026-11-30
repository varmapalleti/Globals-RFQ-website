package com.globalrfq.identity.auth.dto.response;

import com.globalrfq.identity.role.entity.RoleName;
import java.util.List;

public record UserRolesLookupResponse(
        boolean multipleRoles,
        List<RoleName> roles
) {}
