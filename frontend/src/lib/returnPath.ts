import { ROUTES } from '@/lib/constants'

const KEY = 'globalrfq.return-path'

/** Remember the page a signed-out visitor opened (email or export link), so login can return to it. */
export function rememberReturnPath(path: string) {
  if (path !== '/' && path !== ROUTES.DASHBOARD) sessionStorage.setItem(KEY, path)
}

/** Where to go after login. Only paths inside this site are accepted. */
export function getReturnPath(): string {
  const path = sessionStorage.getItem(KEY)
  return path && /^\/(?![/\\])/.test(path) ? path : ROUTES.DASHBOARD
}

export function clearReturnPath() {
  sessionStorage.removeItem(KEY)
}
