import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useAuth } from '@/app/providers/AuthProvider'
import { getErrorMessage } from '@/lib/getErrorMessage'
import { authService } from '../services/auth.service'
import { AuthCard } from '../components/AuthCard'
import { AuthHeader } from '../components/AuthHeader'

interface VerifyEmailLocationState {
  email?: string
}

export function VerifyEmailPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login } = useAuth()
  const email = (location.state as VerifyEmailLocationState | null)?.email ?? ''
  const [code, setCode] = useState('')

  const verifyMutation = useMutation({
    mutationFn: (value: string) => authService.verifyEmail(value),
    onSuccess: (data) => {
      login(data.user)
      navigate('/dashboard', { replace: true })
    },
  })

  const resendMutation = useMutation({
    mutationFn: () => authService.resendVerification(email),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    verifyMutation.mutate(code)
  }

  return (
    <AuthCard>
      <AuthHeader
        title="Verify your email"
        subtitle={email ? `Enter the 6-digit code sent to ${email}.` : 'Enter the 6-digit code sent to your email.'}
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="block text-sm text-text-muted mb-1.5" htmlFor="verification-code">
            Verification code
          </label>
          <input
            id="verification-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            required
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            placeholder="000000"
            className="w-full px-3.5 py-3 rounded-xl border border-border bg-bg text-center text-xl font-semibold tracking-[0.4em] text-heading placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-accent-border"
          />
        </div>

        {(verifyMutation.error || resendMutation.error) && (
          <p role="alert" className="text-sm text-disputed">
            {getErrorMessage(verifyMutation.error ?? resendMutation.error)}
          </p>
        )}

        {resendMutation.isSuccess && (
          <p role="status" className="text-sm text-verified">
            A new verification code was sent.
          </p>
        )}

        <button
          type="submit"
          disabled={verifyMutation.isPending || code.length !== 6}
          className="w-full py-2.5 rounded-xl bg-heading text-bg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {verifyMutation.isPending ? 'Verifying...' : 'Verify and sign in'}
        </button>

        <button
          type="button"
          disabled={!email || resendMutation.isPending}
          onClick={() => resendMutation.mutate()}
          className="text-sm text-accent hover:text-accent-hover disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {resendMutation.isPending ? 'Sending...' : 'Resend verification code'}
        </button>
      </form>
    </AuthCard>
  )
}
