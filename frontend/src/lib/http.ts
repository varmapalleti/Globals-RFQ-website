import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { env } from '@/lib/env'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ROUTES } from '@/lib/constants'
import { queryClient } from '@/lib/query-client'
import type { ApiSuccessResponse, AuthResponse } from '@/types/api'
import { coordinateRefresh } from '@/features/auth/api/refreshCoordinator'
import { normalizeError } from '@/lib/errors'

/** Paths that must NEVER trigger the refresh interceptor. */
const AUTH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/lookup-roles',
  '/api/auth/accept-invite',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/verify-reset-otp',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
])

// Single-flight promise for concurrent 401 → refresh handling
let refreshPromise: Promise<string | null> | null = null

export const http = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  withCredentials: true, // sends refresh_token HttpOnly cookie on every request
  timeout: 35_000,
})

// ── Request interceptor: attach access token from memory ──────────────────
http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

// ── Response interceptor: handle 401 with single-flight refresh ──────────
http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    // Only intercept 401 on non-auth, non-retried requests
    if (
      error.response?.status !== 401 ||
      original._retry ||
      !original.url ||
      AUTH_PATHS.has(new URL(original.url, env.VITE_API_BASE_URL).pathname)
    ) {
      return Promise.reject(error)
    }

    original._retry = true

    try {
      // Single-flight: if another request is already refreshing, queue behind it.
      // Clear the shared promise when the owning attempt settles, not per waiter.
      if (!refreshPromise) {
        refreshPromise = performRefresh().finally(() => {
          refreshPromise = null
        })
      }

      const newToken = await refreshPromise

      if (newToken) {
        original.headers.set('Authorization', `Bearer ${newToken}`)
        return http(original)
      }
    } catch {
      // Refresh failed — handled inside performRefresh
    }

    return Promise.reject(error)
  },
)

/**
 * Call /api/auth/refresh and update the in-memory store.
 * Returns the new access token, or null if refresh failed.
 * An expired refresh cookie clears the session. Transient errors preserve it.
 */
async function performRefresh(): Promise<string | null> {
  try {
    const res = await coordinateRefresh(async () => {
      const response = await http.post<ApiSuccessResponse<AuthResponse>>('/api/auth/refresh')
      return response.data
    })
    const { accessToken, expiresInSeconds, user, activeRole } = res.data

    useAuthStore.getState().setSession(accessToken, expiresInSeconds, user, activeRole)

    return accessToken
  } catch (error) {
    const apiError = normalizeError(error)
    // A rejected/expired refresh cookie means the session is over. Network,
    // gateway, or origin errors are temporary and must not destroy the session.
    if (apiError.httpStatus === 401) {
      useAuthStore.getState().clearSession()
      queryClient.clear()
      window.location.replace(`${ROUTES.LOGIN}?reason=session_expired`)
    }
    return null
  }
}
