import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store/authStore'
import { getReturnPath } from '@/lib/returnPath'

export const Route = createFileRoute('/_guest')({
  component: GuestOnlyGate,
})

function GuestOnlyGate() {
  const accessToken = useAuthStore((session) => session.accessToken)
  return accessToken ? <Navigate to={getReturnPath()} replace /> : <Outlet />
}
