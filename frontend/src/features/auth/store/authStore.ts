import { create } from 'zustand'
import type { UserSummary, RoleName } from '@/types/api'

interface AuthSession {
  accessToken: string | null
  /** Epoch ms when the access token expires */
  expiresAt: number | null
  user: UserSummary | null
  activeRole: RoleName | null
}

interface AuthActions {
  setSession: (
    accessToken: string,
    expiresInSeconds: number,
    user: UserSummary,
    activeRole?: RoleName | null,
  ) => void
  clearSession: () => void
  updateUser: (user: UserSummary) => void
  setActiveRole: (activeRole: RoleName) => void
}

type AuthStore = AuthSession & AuthActions

const initialState: AuthSession = {
  accessToken: null,
  expiresAt: null,
  user: null,
  activeRole: null,
}

export const useAuthStore = create<AuthStore>()((set) => ({
  ...initialState,

  setSession: (accessToken, expiresInSeconds, user, activeRole) =>
    set({
      accessToken,
      expiresAt: Date.now() + expiresInSeconds * 1000,
      user,
      activeRole: activeRole ?? (user.roles[0] as RoleName) ?? null,
    }),

  clearSession: () => set(initialState),

  updateUser: (user) => set({ user }),

  setActiveRole: (activeRole) => set({ activeRole }),
}))

/** Convenience selectors — stable references avoid unnecessary re-renders. */
export const selectIsAuthenticated = (s: AuthStore): boolean => s.accessToken !== null
export const selectUser = (s: AuthStore): UserSummary | null => s.user
export const selectActiveRole = (s: AuthStore): RoleName | null => s.activeRole
export const selectAccessToken = (s: AuthStore): string | null => s.accessToken
export const selectHasRole =
  (role: RoleName) =>
  (s: AuthStore): boolean =>
    s.activeRole ? s.activeRole === role : (s.user?.roles.includes(role) ?? false)
export const selectHasAnyRole =
  (roles: RoleName[]) =>
  (s: AuthStore): boolean =>
    s.activeRole ? roles.includes(s.activeRole) : roles.some((r) => s.user?.roles.includes(r) ?? false)
