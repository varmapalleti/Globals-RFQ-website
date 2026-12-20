package com.globalrfq.identity.auth.service;

import com.globalrfq.identity.audit.entity.AuditEventType;
import com.globalrfq.identity.audit.entity.AuditOutcome;
import com.globalrfq.identity.audit.service.AuditEvent;
import com.globalrfq.identity.audit.service.AuditService;
import com.globalrfq.identity.auth.dto.request.LoginRequest;
import com.globalrfq.identity.auth.dto.request.LookupRolesRequest;
import com.globalrfq.identity.auth.dto.request.ChangePasswordRequest;
import com.globalrfq.identity.auth.dto.response.AuthResponse;
import com.globalrfq.identity.auth.dto.response.AuthResult;
import com.globalrfq.identity.auth.dto.response.UserRolesLookupResponse;
import com.globalrfq.identity.common.config.AppSecurityProperties;
import com.globalrfq.identity.common.config.JwtProperties;
import com.globalrfq.identity.common.exception.BusinessException;
import com.globalrfq.identity.common.exception.ErrorCode;
import com.globalrfq.identity.common.exception.ResourceNotFoundException;
import com.globalrfq.identity.common.security.AuthenticatedUser;
import com.globalrfq.identity.common.security.JwtService;
import com.globalrfq.identity.common.util.ClientInfo;
import com.globalrfq.identity.common.util.HashUtil;
import com.globalrfq.identity.common.util.MaskingUtil;
import com.globalrfq.identity.common.util.TokenGenerator;
import com.globalrfq.identity.notification.model.NotificationRequest;
import com.globalrfq.identity.notification.model.NotificationTemplate;
import com.globalrfq.identity.notification.service.NotificationService;
import com.globalrfq.identity.role.entity.Role;
import com.globalrfq.identity.role.entity.RoleName;
import com.globalrfq.identity.token.entity.RefreshToken;
import com.globalrfq.identity.token.repository.RefreshTokenRepository;
import com.globalrfq.identity.user.dto.UserSummary;
import com.globalrfq.identity.user.entity.User;
import com.globalrfq.identity.user.entity.UserStatus;
import com.globalrfq.identity.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.List;
import java.util.UUID;
import java.util.Locale;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final AppSecurityProperties securityProperties;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final String dummyHash;

    public AuthService(UserRepository userRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       JwtProperties jwtProperties,
                       AppSecurityProperties securityProperties,
                       AuditService auditService,
                       NotificationService notificationService) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.securityProperties = securityProperties;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }


    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResult login(LoginRequest request, ClientInfo client) {
        String email = request.officialEmail().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findForLoginByOfficialEmail(email).orElse(null);

        if (user == null) {
            safePasswordMatches(request.password(), dummyHash);
            auditFailure(null, "USER_NOT_FOUND", email);
            throw invalidCredentials();
        }

        if (user.isLockedNow() || user.getStatus() == UserStatus.LOCKED) {
            safePasswordMatches(request.password(), dummyHash);
            auditFailure(user.getId(), "ACCOUNT_LOCKED", email);
            throw invalidCredentials();
        }


        if (!safePasswordMatches(request.password(), user.getPasswordHash())) {
            registerFailedAttempt(user, email);
            throw invalidCredentials();
        }

        if (user.getStatus() == UserStatus.DISABLED) {
            auditFailure(user.getId(), "ACCOUNT_DISABLED", email);
            throw invalidCredentials();
        }
        if (user.getStatus() == UserStatus.PENDING_VERIFICATION || !user.isOfficialEmailVerified()) {
            auditFailure(user.getId(), "EMAIL_NOT_VERIFIED", email);
            throw new BusinessException(ErrorCode.ACCOUNT_NOT_VERIFIED,
                    "Please verify your official email before signing in");
        }

        RoleName activeRole = request.activeRole();
        java.util.Set<Role> userRoles = user.getRoles();

        if (userRoles.isEmpty()) {
            auditFailure(user.getId(), "NO_ROLES_ASSIGNED", email);
            throw invalidCredentials();
        }

        if (activeRole == null) {
            if (userRoles.size() == 1) {
                // Targeted user has a single role: automatically select it
                activeRole = userRoles.iterator().next().getName();
            } else {
                // Targeted user has multiple roles: require role selection
                auditFailure(user.getId(), "ROLE_NOT_SELECTED", email);
                throw new BusinessException(ErrorCode.ROLE_SELECTION_REQUIRED,
                        "Multiple roles found. Please select a role to sign in.");
            }
        } else {
            if (!hasRole(user, activeRole)) {
                auditFailure(user.getId(), "ROLE_NOT_ASSIGNED", email);
                throw invalidCredentials();
            }
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        AuthResult result = buildAuthResult(user, activeRole, client);
        auditService.record(AuditEvent.of(AuditEventType.LOGIN_SUCCESS, AuditOutcome.SUCCESS,
                "LOGIN", user.getId(), user.getId(), Map.of("activeRole", activeRole.name())));
        return result;
    }

    @Transactional(readOnly = true)
    public UserRolesLookupResponse lookupRoles(LookupRolesRequest request) {
        if (request == null || request.officialEmail() == null || request.officialEmail().isBlank()) {
            return new UserRolesLookupResponse(false, List.of());
        }
        String email = request.officialEmail().trim().toLowerCase(Locale.ROOT);
        return userRepository.findByOfficialEmailIgnoreCase(email)
                .filter(u -> u.getStatus() != UserStatus.DISABLED)
                .map(u -> {
                    List<RoleName> roles = u.getRoles().stream()
                            .map(Role::getName)
                            .sorted()
                            .toList();
                    return new UserRolesLookupResponse(roles.size() > 1, roles);
                })
                .orElseGet(() -> new UserRolesLookupResponse(false, List.of()));
    }

    // noRollbackFor: the "revoke everything" step on token reuse must be committed.
    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResult refresh(String rawToken, ClientInfo client) {
        if (rawToken == null || rawToken.isBlank()) {
            throw tokenInvalid();
        }
        RefreshToken stored = refreshTokenRepository
                .findByTokenHashWithUser(HashUtil.sha256Hex(rawToken))
                .orElseThrow(this::tokenInvalid);
        User user = stored.getUser();

        if (stored.isRevoked()) {
            refreshTokenRepository.revokeAllByUserId(user.getId());
            auditService.record(AuditEvent.of(AuditEventType.TOKEN_REUSE_DETECTED, AuditOutcome.FAILURE,
                    "REFRESH", user.getId(), user.getId(), null));
            log.warn("Refresh token reuse detected for userId={}", user.getId());
            throw tokenInvalid();
        }
        if (stored.isExpired()) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED, "Session expired. Please sign in again");
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            stored.setRevoked(true);
            throw tokenInvalid();
        }

        RoleName activeRole = stored.getActiveRole();
        if (activeRole == null && user.getRoles().size() == 1) {
            activeRole = user.getRoles().iterator().next().getName();
        }
        if (activeRole == null || !hasRole(user, activeRole)) {
            stored.setRevoked(true);
            throw tokenInvalid();
        }

        String newRaw = createRefreshToken(user, activeRole, client);
        stored.setRevoked(true);
        stored.setReplacedBy(HashUtil.sha256Hex(newRaw));

        String access = jwtService.generateAccessToken(user.getId(), user.getOfficialEmail(), List.of(activeRole.name()));
        auditService.record(AuditEvent.of(AuditEventType.TOKEN_REFRESHED, AuditOutcome.SUCCESS,
                "REFRESH", user.getId(), user.getId(), Map.of("activeRole", activeRole.name())));
        return new AuthResult(
                new AuthResponse(access, "Bearer", jwtService.accessTokenTtlSeconds(), activeRole, UserSummary.from(user)),
                newRaw, refreshMaxAgeSeconds());
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHashWithUser(HashUtil.sha256Hex(rawToken)).ifPresent(token -> {
            token.setRevoked(true);
            auditService.record(AuditEvent.of(AuditEventType.LOGOUT, AuditOutcome.SUCCESS,
                    "LOGOUT", token.getUser().getId(), token.getUser().getId(), null));
        });
    }

    @Transactional(readOnly = true)
    public UserSummary currentUser(AuthenticatedUser principal) {
        User user = userRepository.findWithRolesById(principal.id())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.id()));
        return UserSummary.from(user);
    }

    @Transactional
    public void changePassword(AuthenticatedUser principal, ChangePasswordRequest request) {
        User user = userRepository.findWithRolesById(principal.id())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.id()));
        if (user.getStatus() != UserStatus.ACTIVE
                || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS, "Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "New password must be different from your current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        refreshTokenRepository.revokeAllByUserId(user.getId());
        Map<String, String> variables = Map.of("fullName", user.getFullName(), "changedAt", Instant.now().toString());
        if (user.isOfficialEmailVerified()) {
            notificationService.send(NotificationRequest.email(NotificationTemplate.PASSWORD_CHANGED,
                    user.getOfficialEmail(), variables));
        }
        if (user.isPersonalEmailVerified() && user.getPersonalEmail() != null) {
            notificationService.send(NotificationRequest.email(NotificationTemplate.PASSWORD_CHANGED,
                    user.getPersonalEmail(), variables));
        }
        auditService.record(AuditEvent.of(AuditEventType.PASSWORD_CHANGE_SUCCESS, AuditOutcome.SUCCESS,
                "CHANGE_PASSWORD", user.getId(), user.getId(), null));
    }

    private AuthResult buildAuthResult(User user, RoleName activeRole, ClientInfo client) {
        String access = jwtService.generateAccessToken(user.getId(), user.getOfficialEmail(), List.of(activeRole.name()));
        String refresh = createRefreshToken(user, activeRole, client);
        return new AuthResult(
                new AuthResponse(access, "Bearer", jwtService.accessTokenTtlSeconds(), activeRole, UserSummary.from(user)),
                refresh, refreshMaxAgeSeconds());
    }

    private boolean safePasswordMatches(String rawPassword, String encodedPassword) {
        if (rawPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            passwordEncoder.matches(UUID.randomUUID().toString(), dummyHash);
            return false;
        }
        return passwordEncoder.matches(rawPassword, encodedPassword);
    }

    private String createRefreshToken(User user, RoleName activeRole, ClientInfo client) {
        String raw = TokenGenerator.randomToken();
        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setActiveRole(activeRole);
        token.setTokenHash(HashUtil.sha256Hex(raw));
        token.setExpiresAt(Instant.now().plus(Duration.ofDays(jwtProperties.refreshTokenExpiryDays())));
        token.setIpAddress(client.ipAddress());
        token.setUserAgent(client.userAgent());
        refreshTokenRepository.save(token);
        return raw;
    }

    private void registerFailedAttempt(User user, String email) {
        int attempts = user.getFailedLoginAttempts() + 1;
        boolean lock = attempts >= securityProperties.maxFailedLoginAttempts();
        if (lock) {
            user.setLockedUntil(Instant.now().plus(Duration.ofMinutes(securityProperties.lockDurationMinutes())));
            user.setFailedLoginAttempts(0);
        } else {
            user.setFailedLoginAttempts(attempts);
        }
        userRepository.save(user);

        auditFailure(user.getId(), "INVALID_PASSWORD", email);
        if (lock) {
            auditService.record(AuditEvent.of(AuditEventType.ACCOUNT_LOCKED, AuditOutcome.SUCCESS,
                    "LOCK", null, user.getId(),
                    Map.of("lockMinutes", securityProperties.lockDurationMinutes())));
            log.warn("Account locked after repeated failures: userId={}", user.getId());
        }
    }

    private void auditFailure(Long userId, String reason, String email) {
        auditService.record(AuditEvent.of(AuditEventType.LOGIN_FAILED, AuditOutcome.FAILURE,
                "LOGIN", null, userId, Map.of("reason", reason, "email", MaskingUtil.maskEmail(email))));
    }

    private boolean hasRole(User user, RoleName roleName) {
        return user.getRoles().stream().map(Role::getName).anyMatch(roleName::equals);
    }

    private long refreshMaxAgeSeconds() {
        return Duration.ofDays(jwtProperties.refreshTokenExpiryDays()).toSeconds();
    }

    private BusinessException invalidCredentials() {
        return new BusinessException(ErrorCode.INVALID_CREDENTIALS, "Invalid email or password");
    }

    private BusinessException tokenInvalid() {
        return new BusinessException(ErrorCode.TOKEN_INVALID, "Invalid or expired session. Please sign in again");
    }
}
