package com.globalrfq.identity.internal;

import com.globalrfq.identity.common.exception.BusinessException;
import com.globalrfq.identity.common.exception.ErrorCode;
import com.globalrfq.identity.common.security.AuthenticatedUser;
import com.globalrfq.identity.common.security.JwtService;
import com.globalrfq.identity.role.entity.Role;
import com.globalrfq.identity.role.entity.RoleName;
import com.globalrfq.identity.user.entity.User;
import com.globalrfq.identity.user.entity.UserStatus;
import com.globalrfq.identity.user.repository.UserRepository;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InternalIdentityControllerTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository users;

    private InternalIdentityController controller;

    @BeforeEach
    void setUp() {
        controller = new InternalIdentityController(jwtService, users);
    }

    @Test
    void validateScopesReturnedRolesToSessionActiveRoleWhenUserHasMultipleDbRoles() {
        Claims claims = mock(Claims.class);
        when(jwtService.parse("jwt-token")).thenReturn(claims);
        when(jwtService.toAuthenticatedUser(claims))
                .thenReturn(new AuthenticatedUser(42L, "multi@globalrfq.test", Set.of("REVIEWER")));

        User user = activeMultiRoleUser(42L, "multi@globalrfq.test", RoleName.ADMIN, RoleName.REVIEWER);
        when(users.findWithRolesById(42L)).thenReturn(Optional.of(user));

        var response = controller.validate("Bearer jwt-token");

        assertEquals(42L, response.data().userId());
        assertEquals(List.of("REVIEWER"), response.data().roles());
    }

    @Test
    void validateRejectsTokenWhenSessionRoleWasRevokedInDatabase() {
        Claims claims = mock(Claims.class);
        when(jwtService.parse("jwt-token")).thenReturn(claims);
        when(jwtService.toAuthenticatedUser(claims))
                .thenReturn(new AuthenticatedUser(42L, "multi@globalrfq.test", Set.of("ADMIN")));

        User user = activeMultiRoleUser(42L, "multi@globalrfq.test", RoleName.REVIEWER);
        when(users.findWithRolesById(42L)).thenReturn(Optional.of(user));

        BusinessException ex = assertThrows(BusinessException.class, () -> controller.validate("Bearer jwt-token"));
        assertEquals(ErrorCode.TOKEN_INVALID, ex.getErrorCode());
    }

    private User activeMultiRoleUser(Long id, String email, RoleName... assignedRoles) {
        User user = new User();
        user.setId(id);
        user.setOfficialEmail(email);
        user.setStatus(UserStatus.ACTIVE);
        for (RoleName roleName : assignedRoles) {
            Role role = new Role();
            role.setName(roleName);
            user.getRoles().add(role);
        }
        return user;
    }
}
