import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, Mail } from 'lucide-react'
import {
  loginSchema,
  LOGIN_ROLE_REQUIRED_MESSAGE,
  ROLE_OPTIONS,
  type LoginFormValues,
} from '@/features/auth/schemas/authSchemas'
import { useLogin } from '@/features/auth/hooks/useAuthMutations'
import { normalizeError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { cn } from '@/lib/utils'

export function LoginForm() {
  const navigate = useNavigate()
  const login = useLogin()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    // No role is preselected: the user must choose one (see LOGIN_ROLE_REQUIRED_MESSAGE).
    defaultValues: { officialEmail: '', password: '', activeRole: undefined },
  })

  async function onSubmit(values: LoginFormValues) {
    try {
      await login.mutateAsync(values)
    } catch (err) {
      const apiErr = normalizeError(err)

      // Safety net: the server says this account needs a role and none was accepted.
      if (apiErr.errorCode === 'ROLE_SELECTION_REQUIRED') {
        setError('activeRole', { message: LOGIN_ROLE_REQUIRED_MESSAGE })
        return
      }

      // Map field errors to form fields
      for (const [field, messages] of Object.entries(apiErr.fieldErrors)) {
        const message = messages[0]
        if (field === 'officialEmail' || field === 'password' || field === 'activeRole') {
          setError(field as keyof LoginFormValues, { message })
        }
      }
    }
  }

  const isPending = isSubmitting || login.isPending

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Sign in form"
      className="space-y-5"
    >
      <FormField
        id="login-email"
        label="Official Email"
        error={errors.officialEmail?.message}
        required
      >
        <Input
          {...register('officialEmail')}
          id="login-email"
          type="email"
          autoComplete="username"
          placeholder="you@company.com"
          icon={<Mail />}
          hasError={!!errors.officialEmail}
          disabled={isPending}
        />
      </FormField>

      <FormField id="login-password" label="Password" error={errors.password?.message} required>
        <PasswordField
          {...register('password')}
          id="login-password"
          autoComplete="current-password"
          placeholder="••••••••"
          hasError={!!errors.password}
          disabled={isPending}
        />
      </FormField>

      <FormField
        id="login-role"
        label="Role"
        error={errors.activeRole?.message}
        description="Choose the role assigned to your account."
        required
      >
        <select
          {...register('activeRole')}
          id="login-role"
          defaultValue=""
          disabled={isPending}
          className={cn(
            'flex h-11 w-full rounded-lg border border-input bg-white px-3 py-2 text-sm text-foreground transition-colors',
            'hover:border-brand-200 focus-visible:border-brand-900 focus-visible:ring-2 focus-visible:ring-brand-900/20 focus-visible:outline-none',
            'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
            errors.activeRole && 'border-destructive text-destructive',
          )}
        >
          <option value="">Select your role</option>
          {ROLE_OPTIONS.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </FormField>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void navigate({ to: '/forgot-password' })}
          className="rounded text-sm font-semibold text-red-brand-600 hover:text-red-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Forgot password?
        </button>
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          'Sign In'
        )}
      </Button>
    </form>
  )
}
