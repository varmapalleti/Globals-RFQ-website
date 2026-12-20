import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { renderWithProviders } from './test-utils'
import { useAuthStore } from '@/features/auth/store/authStore'
import { server } from './mocks/server'

const mockNavigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}))

const ROLE_REQUIRED = 'You must choose the role'

describe('LoginForm Component', () => {
  const requests: Array<{ path: string; body: Record<string, unknown> | null }> = []

  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().clearSession()
    requests.length = 0
    server.events.on('request:start', ({ request }) => {
      const path = new URL(request.url).pathname
      void request
        .clone()
        .json()
        .then((body: Record<string, unknown>) => requests.push({ path, body }))
        .catch(() => requests.push({ path, body: null }))
    })
  })
  afterEach(() => {
    server.events.removeAllListeners()
  })

  const loginRequests = () => requests.filter((r) => r.path.endsWith('/api/auth/login'))

  async function fillCredentials(email: string, password = 'ValidPass1!') {
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/official email/i), email)
    await user.type(screen.getByLabelText(/^password/i), password)
    return user
  }

  it('renders email, password and a role dropdown with nothing preselected', () => {
    renderWithProviders(<LoginForm />)

    expect(screen.getByLabelText(/official email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument()
    const role = screen.getByLabelText<HTMLSelectElement>(/^role/i)
    expect(role).toBeInTheDocument()
    expect(role.value).toBe('')
    const labels = within(role)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(labels).toEqual([
      'Select your role',
      'Admin',
      'Quotation Manager',
      'Reviewer',
      'Marketing Executive',
      'Super Admin',
      'Viewer',
    ])
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /forgot password\?/i })).toBeInTheDocument()
  })

  it('shows "You must choose the role" and sends nothing when no role is selected', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('test@company.com')

    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByText(ROLE_REQUIRED)).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(loginRequests()).toHaveLength(0)
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('removes the role error as soon as a role is chosen', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('test@company.com')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    await screen.findByText(ROLE_REQUIRED)

    await user.selectOptions(screen.getByLabelText(/^role/i), 'ADMIN')

    await waitFor(() => expect(screen.queryByText(ROLE_REQUIRED)).not.toBeInTheDocument())
  })

  it('signs in a single-role user who chooses their role', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('test@company.com')
    await user.selectOptions(screen.getByLabelText(/^role/i), 'ADMIN')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(useAuthStore.getState().accessToken).toBe('mock-access-token')
      expect(useAuthStore.getState().activeRole).toBe('ADMIN')
      expect(useAuthStore.getState().user?.officialEmail).toBe('test@company.com')
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/dashboard' })
    })
    expect(loginRequests()[0]?.body?.activeRole).toBe('ADMIN')
  })

  it('signs in a multi-role user with the role they chose', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('multi@company.com')
    await user.selectOptions(screen.getByLabelText(/^role/i), 'QUOTATION_MANAGER')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(useAuthStore.getState().accessToken).toBe('mock-access-token')
      expect(useAuthStore.getState().activeRole).toBe('QUOTATION_MANAGER')
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/dashboard' })
    })
    expect(loginRequests()).toHaveLength(1)
    expect(loginRequests()[0]?.body?.activeRole).toBe('QUOTATION_MANAGER')
  })

  it('does not look up roles while the e-mail is typed (nothing about accounts is revealed)', async () => {
    renderWithProviders(<LoginForm />)
    await fillCredentials('multi@company.com')
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(requests.filter((r) => r.path.endsWith('/lookup-roles'))).toHaveLength(0)
    expect(requests).toHaveLength(0)
  })

  it('does not sign in when the chosen role is not held by the account, and says nothing about roles', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('test@company.com') // holds ADMIN only
    await user.selectOptions(screen.getByLabelText(/^role/i), 'SUPER_ADMIN')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => expect(loginRequests()).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(screen.queryByText(ROLE_REQUIRED)).not.toBeInTheDocument()
  })

  it('does not sign in when credentials are invalid', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('test@company.com', 'WrongPass1!')
    await user.selectOptions(screen.getByLabelText(/^role/i), 'ADMIN')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(useAuthStore.getState().accessToken).toBeNull()
      expect(mockNavigate).not.toHaveBeenCalled()
    })
    expect(loginRequests()).toHaveLength(1)
  })

  it('handles unverified email login attempt properly', async () => {
    renderWithProviders(<LoginForm />)
    const user = await fillCredentials('unverified@company.com')
    await user.selectOptions(screen.getByLabelText(/^role/i), 'ADMIN')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(useAuthStore.getState().accessToken).toBeNull()
      expect(mockNavigate).not.toHaveBeenCalled()
    })
    expect(loginRequests()).toHaveLength(1)
  })
})
