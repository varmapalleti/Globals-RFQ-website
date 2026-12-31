import * as React from 'react'
import { createFileRoute, Navigate, Outlet, useRouterState } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { ROUTES } from '@/lib/constants'
import { clearReturnPath } from '@/lib/returnPath'

export const Route = createFileRoute('/_authenticated')({
  component: AuthenticatedGate,
})

/**
 * Route guards run before React effects. Keeping this check in beforeLoad sent
 * every hard refresh to /login before the HttpOnly refresh cookie was restored.
 * The root route waits for session restoration, so this component can safely
 * decide whether to render protected content afterwards.
 */
function AuthenticatedGate() {
  const accessToken = useAuthStore((session) => session.accessToken)
  const user = useAuthStore((session) => session.user)
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  // The remembered page is only needed until the user has arrived inside the app.
  const arrived = Boolean(accessToken) && !user?.mustChangePassword
  React.useEffect(() => {
    if (arrived) clearReturnPath()
  }, [arrived])

  if (!accessToken) return <Navigate to={ROUTES.LOGIN} replace />
  if (user?.mustChangePassword && pathname !== ROUTES.CHANGE_PASSWORD) {
    return <Navigate to={ROUTES.CHANGE_PASSWORD} replace />
  }
  if (!user?.mustChangePassword && pathname === ROUTES.CHANGE_PASSWORD) {
    return <Navigate to={ROUTES.DASHBOARD} replace />
  }
  return <Outlet />
}
