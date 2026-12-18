import { useSlide, useSlidingPill } from '../hooks/useMotion'
import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { resetPassword, signIn, signUp, useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabaseClient'

import { AuthLayout } from '../components/AuthLayout'
import { Icon } from '../components/Design'

function friendlyAuthMessage(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('rate limit')) {
    return 'Too many requests. Please wait a while before trying again.'
  }
  return message
}

export default function LoginPage() {
  const { user, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const tabs = useSlidingPill<HTMLDivElement>(isSignUp)
  const form = useSlide<HTMLFormElement>(
    showResetPassword ? 2 : Number(isSignUp),
    18,
  )
  const navigate = useNavigate()
  const from = useLocation().state?.from
  const destination =
    typeof from === 'string' && /^\/app(?:\?|$|\/settings$)/.test(from)
      ? from
      : '/app'
  /** Blocks double submit before React re-renders `disabled` on the button. */
  const authActionLock = useRef(false)

  if (!isSupabaseConfigured) {
    return (
      <AuthLayout>
        <h1>Sign in unavailable</h1>
        <p>Configure Supabase to connect this app to your account.</p>
      </AuthLayout>
    )
  }

  if (!loading && user) {
    return <Navigate to={destination} replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authActionLock.current) return
    authActionLock.current = true
    setError(null)
    setSuccess(null)
    setBusy(true)

    try {
      if (isSignUp) {
        if (!username.trim()) {
          setError('Username is required')
          return
        }
        const { data, error: authError } = await signUp(
          email,
          password,
          username.trim(),
        )
        if (authError) {
          setError(friendlyAuthMessage(authError.message))
        } else if (data?.session) {
          navigate(destination, { replace: true })
        } else {
          setSuccess('Check your email to confirm your account, then sign in.')
          setIsSignUp(false)
          setPassword('')
        }
      } else {
        const { error: authError } = await signIn(email, password)
        if (authError) {
          setError(friendlyAuthMessage(authError.message))
        } else {
          navigate(destination, { replace: true })
        }
      }
    } catch {
      setError('An unexpected error occurred')
    } finally {
      setBusy(false)
      authActionLock.current = false
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authActionLock.current) return
    authActionLock.current = true
    setError(null)
    setSuccess(null)
    setBusy(true)

    try {
      const { success: ok, error: resetError } = await resetPassword(email)
      if (!ok && resetError) {
        setError(friendlyAuthMessage(resetError))
      } else {
        setSuccess('Password reset email sent. Check your inbox.')
        setEmail('')
      }
    } catch {
      setError('An unexpected error occurred')
    } finally {
      setBusy(false)
      authActionLock.current = false
    }
  }

  const changeMode = (mode: 'login' | 'signup' | 'reset') => {
    setIsSignUp(mode === 'signup')
    setShowResetPassword(mode === 'reset')
    setPassword('')
    setVisible(false)
    setSuccess(null)
    setError(null)
  }

  return (
    <AuthLayout>
      <div ref={tabs} className="auth-tabs" aria-label="Account options">
        <button
          type="button"
          disabled={busy}
          aria-pressed={!isSignUp}
          onClick={() => changeMode('login')}
        >
          Sign in
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={isSignUp}
          onClick={() => changeMode('signup')}
        >
          Create account
        </button>
      </div>
      <h1>
        {showResetPassword
          ? 'Reset password'
          : isSignUp
            ? 'Create an account'
            : 'Welcome back.'}
      </h1>
      <p>
        {showResetPassword
          ? 'Enter your email and we’ll send you a reset link.'
          : isSignUp
            ? 'Set up your space to start planning together.'
            : 'Sign in to your shared space.'}
      </p>
      <form
        ref={form}
        className="form-stack"
        onSubmit={showResetPassword ? handleResetPassword : handleSubmit}
      >
        {isSignUp && (
          <label>
            Display name
            <span className="input-wrap">
              <Icon name="person" />
              <input
                name="username"
                autoComplete="nickname"
                placeholder="Your name"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </span>
          </label>
        )}
        <label>
          Email address
          <span className="input-wrap">
            <Icon name="mail" />
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </span>
        </label>
        {!showResetPassword && (
          <div>
            <div className="label-line">
              <label htmlFor="password">Password</label>
              {!isSignUp && (
                <button
                  className="text-action"
                  type="button"
                  disabled={busy}
                  onClick={() => changeMode('reset')}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="input-wrap">
              <Icon name="lock" />
              <input
                id="password"
                type={visible ? 'text' : 'password'}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                placeholder={
                  isSignUp ? 'Create a password' : 'Enter your password'
                }
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                className="visibility"
                type="button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}
              >
                <Icon name={visible ? 'hidden' : 'eye'} size={18} />
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="notice" role="status">
            {success}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? 'Please wait…'
            : showResetPassword
              ? 'Send reset link'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          <Icon name="arrow" size={18} />
        </button>
      </form>
      {showResetPassword && (
        <button
          className="text-action mt-4"
          onClick={() => changeMode('login')}
        >
          Back to sign in
        </button>
      )}
    </AuthLayout>
  )
}
