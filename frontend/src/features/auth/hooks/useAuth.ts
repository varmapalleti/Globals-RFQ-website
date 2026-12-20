import {
  useAuthStore,
  selectUser,
  selectActiveRole,
  selectIsAuthenticated,
  selectHasRole,
  selectHasAnyRole,
} from '@/features/auth/store/authStore'
import type { RoleName, UserSummary } from '@/types/api'

export function resolveEffectiveRole(
  user: UserSummary | null,
  activeRole: RoleName | null,
): RoleName {
  if (activeRole) return activeRole
  if (user?.roles.includes('SUPER_ADMIN')) return 'SUPER_ADMIN'
  if (user?.roles.includes('ADMIN')) return 'ADMIN'
  return user?.roles[0] ?? 'VIEWER'
}

/**
 * Central auth hook — use this everywhere in the UI instead of reaching into the store directly.
 * Provides stable selector references to avoid unnecessary re-renders.
 */
export function useAuth() {
  const user = useAuthStore(selectUser)
  const activeRole = useAuthStore(selectActiveRole)
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const effectiveRole = resolveEffectiveRole(user, activeRole)

  return {
    user,
    activeRole,
    effectiveRole,
    isAuthenticated,
    hasRole: (role: RoleName) =>
      activeRole ? activeRole === role : (user?.roles.includes(role) ?? false),
    hasAnyRole: (roles: RoleName[]) =>
      activeRole ? roles.includes(activeRole) : roles.some((r) => user?.roles.includes(r) ?? false),
    mustChangePassword: user?.mustChangePassword ?? false,
  }
}

export { selectHasRole, selectHasAnyRole, selectActiveRole }
