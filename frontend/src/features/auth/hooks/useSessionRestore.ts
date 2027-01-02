import * as React from 'react'
import * as authApi from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/authStore'
import { normalizeError } from '@/lib/errors'
import { isDemoMode } from '@/lib/env'
import { rememberReturnPath } from '@/lib/returnPath'
import { restoreDemoSession } from '@/features/auth/demoSession'

type Status = 'loading' | 'ready' | 'unauthenticated' | 'unavailable'

const GUEST_PATHS = new Set(['/login', '/forgot-password', '/verify-email', '/accept-invite'])

function isGuestPath(): boolean {
  if (typeof window === 'undefined') return false
  const normalized = window.location.pathname.replace(/\/+$/, '') || '/'
  return GUEST_PATHS.has(normalized)
}

function isTransientError(apiErr: ReturnType<typeof normalizeError>): boolean {
  return (
    apiErr.httpStatus === 502 ||
    apiErr.httpStatus === 503 ||
    apiErr.httpStatus === 504 ||
    apiErr.status === 503 ||
    apiErr.errorCode === 'SERVICE_UNAVAILABLE' ||
    apiErr.errorCode === 'NETWORK_ERROR' ||
    apiErr.errorCode === 'TIMEOUT'
  )
}

/**
 * On app mount, attempt ONE refresh to restore the session from the HttpOnly cookie.
 * Uses coordinateRefresh so React StrictMode double-mounts share a single in-flight call.
 *
 * On guest routes (login, forgot password, invite, verify email), transient gateway errors
 * do not block the page so users can still interact as soon as the backend recovers.
 */
export function useSessionRestore(): {
  status: Status
  errorMessage: string
  retry: () => void
} {
  const [status, setStatus] = React.useState<Status>('loading')
  const [attempt, setAttempt] = React.useState(0)
  const [errorMessage, setErrorMessage] = React.useState('')
  const setSession = useAuthStore((s) => s.setSession)
  const clearSession = useAuthStore((s) => s.clearSession)

  const retry = React.useCallback(() => {
    setErrorMessage('')
    setStatus((current) => {
      if (current === 'loading') return current
      setAttempt((value) => value + 1)
      return 'loading'
    })
  }, [])

  React.useEffect(() => {
    let active = true
    let retryTimer: number | undefined

    if (isDemoMode) {
      if (!restoreDemoSession()) clearSession()
      setStatus('ready')
      return () => {
        active = false
      }
    }

    authApi
      .refresh()
      .then((data) => {
        if (!active) return
        const { accessToken, expiresInSeconds, user, activeRole } = data.data
        setSession(accessToken, expiresInSeconds, user, activeRole)
        setStatus('ready')
      })
      .catch((err) => {
        if (!active) return
        const apiErr = normalizeError(err)
        // Only a rejected refresh cookie means the session is actually over.
        if (apiErr.httpStatus === 401) {
          if (!isGuestPath()) rememberReturnPath(window.location.pathname)
          clearSession()
          setStatus('unauthenticated')
        } else if (isTransientError(apiErr) && isGuestPath()) {
          // Never block public auth pages behind a session-restore error wall.
          setStatus('unauthenticated')
        } else if (attempt < 2 && isTransientError(apiErr)) {
          // Gateway/service warmup delay: retry automatically after 2s.
          retryTimer = window.setTimeout(() => {
            if (active) {
              setAttempt((prev) => prev + 1)
            }
          }, 2000)
        } else {
          // Preserve session state and let the user retry after a transient failure.
          setErrorMessage(apiErr.message)
          setStatus('unavailable')
        }
      })
    return () => {
      active = false
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer)
      }
    }
  }, [attempt, setSession, clearSession])

  return { status, errorMessage, retry }
}
