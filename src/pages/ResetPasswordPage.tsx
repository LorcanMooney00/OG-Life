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
  const navigate = useNavigate()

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
      setError('Password must be at least 6 characters')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setBusy(true)

    try {
      const { success, error: updateError } = await updatePassword(newPassword)
      if (!success && updateError) {
        setError(updateError)
      } else {
        navigate('/login', { replace: true })
      }
    } catch {
      setError('An unexpected error occurred')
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
            : 'New password'}
      </h1>
      {!isSupabaseConfigured ? (
        <p>Configure Supabase to reset your password.</p>
      ) : isValidSession === null ? (
        <p role="status">Checking your reset link…</p>
      ) : isValidSession === false ? (
        <>
          <p>Request a fresh reset link from the sign-in screen.</p>
          <button className="primary" onClick={() => navigate('/login')}>
            Back to sign in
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
