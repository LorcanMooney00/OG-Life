import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { updatePassword } from '../lib/auth'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

import { AuthLayout } from '../components/AuthLayout'

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [isValidSession, setIsValidSession] = useState<boolean | null>(null)
  const [updated, setUpdated] = useState(false)
  const navigate = useNavigate()
  useEffect(() => {
    document.title = 'New password · OG Life'
  }, [])

  useEffect(() => {
    if (!supabase) {
      return
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setIsValidSession(true)
      } else {
        setIsValidSession(false)
        setError('Invalid or expired reset link. Request a new password reset.')
      }
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 6) {
      setError('Use at least six characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Those passwords don’t match.')
      return
    }

    setBusy(true)

    try {
      const { success, error: updateError } = await updatePassword(newPassword)
      if (!success && updateError) {
        setError(updateError)
      } else {
        setUpdated(true)
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <h1>
        {!isSupabaseConfigured
          ? 'Reset unavailable'
          : isValidSession === false
            ? 'Link expired'
            : updated
              ? 'Password updated'
              : 'New password'}
      </h1>
      {!isSupabaseConfigured ? (
        <p>We’re having trouble starting up. Please try again later.</p>
      ) : isValidSession === null ? (
        <p role="status">Checking your reset link…</p>
      ) : isValidSession === false ? (
        <>
          <p>Request a fresh reset link from the sign-in screen.</p>
          <button className="primary" onClick={() => navigate('/login')}>
            Back to sign in
          </button>
        </>
      ) : updated ? (
        <>
          <p>You’re signed in. Use your new password next time.</p>
          <button
            className="primary"
            onClick={() => navigate('/app', { replace: true })}
          >
            Open OG Life
          </button>
        </>
      ) : (
        <>
          <p>Choose a password with at least six characters.</p>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  )
}
