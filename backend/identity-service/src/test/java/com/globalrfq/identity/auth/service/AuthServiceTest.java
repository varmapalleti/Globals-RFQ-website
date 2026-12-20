package com.globalrfq.identity.auth.service;

import com.globalrfq.identity.audit.service.AuditService;
import com.globalrfq.identity.common.config.AppSecurityProperties;
import com.globalrfq.identity.common.config.JwtProperties;
import com.globalrfq.identity.common.exception.BusinessException;
import com.globalrfq.identity.common.security.JwtService;
import com.globalrfq.identity.common.util.ClientInfo;
import com.globalrfq.identity.notification.service.NotificationService;
import com.globalrfq.identity.role.entity.Role;
import com.globalrfq.identity.role.entity.RoleName;
import com.globalrfq.identity.token.entity.RefreshToken;
import com.globalrfq.identity.token.repository.RefreshTokenRepository;
import com.globalrfq.identity.user.entity.User;
import com.globalrfq.identity.user.entity.UserStatus;
import com.globalrfq.identity.user.repository.UserRepository;
import com.globalrfq.identity.auth.dto.request.LoginRequest;
import com.globalrfq.identity.auth.dto.request.LookupRolesRequest;
import com.globalrfq.identity.auth.dto.response.AuthResult;
import com.globalrfq.identity.auth.dto.response.UserRolesLookupResponse;
import com.globalrfq.identity.common.exception.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
    @Mock private UserRepository users;
    @Mock private RefreshTokenRepository refreshTokens;
    @Mock private PasswordEncoder passwords;
    @Mock private JwtService jwt;
    @Mock private AuditService audit;
    @Mock private NotificationService notifications;

    private AuthService service;

    @BeforeEach
    void setUp() {
        when(passwords.encode(anyString())).thenReturn("test-dummy-hash");
        service = new AuthService(users, refreshTokens, passwords, jwt,
                new JwtProperties("dGVzdC1zZWNyZXQtdGhhdC1pcy1hdC1sZWFzdC0zMi1ieXRlcyE=", "test", 15, 30),
                new AppSecurityProperties(5, 15, 10, 5, 5, 24, false), audit, notifications);
    }

    @Test
    void loginForUnknownEmailUsesDummyPasswordCheckAndAuditsFailure() {
        when(users.findForLoginByOfficialEmail("missing@example.test")).thenReturn(Optional.empty());
        when(passwords.matches("bad-password", "test-dummy-hash")).thenReturn(false);

        assertThrows(BusinessException.class, () -> service.login(
                new LoginRequest("Missing@Example.Test", "bad-password", RoleName.ADMIN),
                new ClientInfo("127.0.0.1", "JUnit")));

        verify(passwords).matches("bad-password", "test-dummy-hash");
        verify(audit).record(any());
        verifyNoInteractions(refreshTokens, jwt, notifications);
    }

    @Test
    void loginWithAssignedRoleSucceedsAndScopesSessionToActiveRole() {
        User user = new User();
        user.setId(42L);
        user.setFullName("Ritesh Admin");
        user.setOfficialEmail("admin@example.com");
        user.setPasswordHash("encoded-password");
        user.setStatus(UserStatus.ACTIVE);
        user.setOfficialEmailVerified(true);

        Role adminRole = new Role();
        adminRole.setId(1L);
        adminRole.setName(RoleName.ADMIN);

        Role reviewerRole = new Role();
        reviewerRole.setId(2L);
        reviewerRole.setName(RoleName.REVIEWER);

        user.setRoles(Set.of(adminRole, reviewerRole));

        when(users.findForLoginByOfficialEmail("admin@example.com")).thenReturn(Optional.of(user));
        when(passwords.matches("secret-pass", "encoded-password")).thenReturn(true);
        when(jwt.generateAccessToken(42L, "admin@example.com", List.of("ADMIN"))).thenReturn("scoped-access-token");
        when(jwt.accessTokenTtlSeconds()).thenReturn(900L);

        AuthResult result = service.login(
                new LoginRequest("admin@example.com", "secret-pass", RoleName.ADMIN),
                new ClientInfo("127.0.0.1", "JUnit"));

        assertNotNull(result);
        assertEquals("scoped-access-token", result.response().accessToken());
        assertEquals(RoleName.ADMIN, result.response().activeRole());
        assertEquals(42L, result.response().user().id());

        ArgumentCaptor<RefreshToken> tokenCaptor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokens).save(tokenCaptor.capture());
        assertEquals(RoleName.ADMIN, tokenCaptor.getValue().getActiveRole());
        assertEquals(user, tokenCaptor.getValue().getUser());
    }

    @Test
    void loginWithUnassignedRoleFailsAndAuditsRoleNotAssigned() {
        User user = new User();
        user.setId(42L);
        user.setFullName("Ritesh User");
        user.setOfficialEmail("user@example.com");
        user.setPasswordHash("encoded-password");
        user.setStatus(UserStatus.ACTIVE);
        user.setOfficialEmailVerified(true);

        Role reviewerRole = new Role();
        reviewerRole.setId(2L);
        reviewerRole.setName(RoleName.REVIEWER);
        user.setRoles(Set.of(reviewerRole));

        when(users.findForLoginByOfficialEmail("user@example.com")).thenReturn(Optional.of(user));
        when(passwords.matches("secret-pass", "encoded-password")).thenReturn(true);

        assertThrows(BusinessException.class, () -> service.login(
                new LoginRequest("user@example.com", "secret-pass", RoleName.ADMIN),
                new ClientInfo("127.0.0.1", "JUnit")));

        verify(audit).record(any());
        verifyNoInteractions(jwt, refreshTokens);
    }

    @Test
    void loginWithSingleRoleWithoutActiveRoleSucceedsAutomatically() {
        User user = new User();
        user.setId(50L);
        user.setFullName("Single Role User");
        user.setOfficialEmail("single@example.com");
        user.setPasswordHash("encoded-password");
        user.setStatus(UserStatus.ACTIVE);
        user.setOfficialEmailVerified(true);

        Role reviewerRole = new Role();
        reviewerRole.setId(2L);
        reviewerRole.setName(RoleName.REVIEWER);
        user.setRoles(Set.of(reviewerRole));

        when(users.findForLoginByOfficialEmail("single@example.com")).thenReturn(Optional.of(user));
        when(passwords.matches("secret-pass", "encoded-password")).thenReturn(true);
        when(jwt.generateAccessToken(50L, "single@example.com", List.of("REVIEWER"))).thenReturn("auto-token");
        when(jwt.accessTokenTtlSeconds()).thenReturn(900L);

        // activeRole is null (field hidden in frontend for single-role user)
        AuthResult result = service.login(
                new LoginRequest("single@example.com", "secret-pass", null),
                new ClientInfo("127.0.0.1", "JUnit"));

        assertNotNull(result);
        assertEquals("auto-token", result.response().accessToken());
        assertEquals(RoleName.REVIEWER, result.response().activeRole());
    }

    @Test
    void loginWithMultipleRolesWithoutActiveRoleThrowsRoleSelectionRequired() {
        User user = new User();
        user.setId(60L);
        user.setFullName("Multi Role User");
        user.setOfficialEmail("multi@example.com");
        user.setPasswordHash("encoded-password");
        user.setStatus(UserStatus.ACTIVE);
        user.setOfficialEmailVerified(true);

        Role adminRole = new Role();
        adminRole.setId(1L);
        adminRole.setName(RoleName.ADMIN);

        Role qmRole = new Role();
        qmRole.setId(3L);
        qmRole.setName(RoleName.QUOTATION_MANAGER);
        user.setRoles(Set.of(adminRole, qmRole));

        when(users.findForLoginByOfficialEmail("multi@example.com")).thenReturn(Optional.of(user));
        when(passwords.matches("secret-pass", "encoded-password")).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.login(
                new LoginRequest("multi@example.com", "secret-pass", null),
                new ClientInfo("127.0.0.1", "JUnit")));

        assertEquals(ErrorCode.ROLE_SELECTION_REQUIRED, ex.getErrorCode());
        verify(audit).record(any());
        verifyNoInteractions(jwt, refreshTokens);
    }

    @Test
    void lookupRolesReturnsMultipleTrueWhenUserHasMultipleRoles() {
        User user = new User();
        user.setId(70L);
        user.setStatus(UserStatus.ACTIVE);

        Role adminRole = new Role();
        adminRole.setName(RoleName.ADMIN);
        Role reviewerRole = new Role();
        reviewerRole.setName(RoleName.REVIEWER);
        user.setRoles(Set.of(adminRole, reviewerRole));

        when(users.findByOfficialEmailIgnoreCase("multi@example.com")).thenReturn(Optional.of(user));

        UserRolesLookupResponse res = service.lookupRoles(new LookupRolesRequest("multi@example.com"));
        assertTrue(res.multipleRoles());
        assertEquals(2, res.roles().size());
        assertTrue(res.roles().contains(RoleName.ADMIN));
        assertTrue(res.roles().contains(RoleName.REVIEWER));
        verify(users, never()).findForLoginByOfficialEmail(anyString());
    }

    @Test
    void lookupRolesReturnsMultipleFalseWhenUserHasSingleRole() {
        User user = new User();
        user.setId(80L);
        user.setStatus(UserStatus.ACTIVE);

        Role reviewerRole = new Role();
        reviewerRole.setName(RoleName.REVIEWER);
        user.setRoles(Set.of(reviewerRole));

        when(users.findByOfficialEmailIgnoreCase("single@example.com")).thenReturn(Optional.of(user));

        UserRolesLookupResponse res = service.lookupRoles(new LookupRolesRequest("single@example.com"));
        assertFalse(res.multipleRoles());
        assertEquals(List.of(RoleName.REVIEWER), res.roles());
        verify(users, never()).findForLoginByOfficialEmail(anyString());
    }
}
