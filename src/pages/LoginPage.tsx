import { useSlide } from '../hooks/useMotion'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { resetPassword, signIn, signUp, useAuth } from '../lib/auth'
import { isGuest } from '../lib/guest/guest'
import { isSupabaseConfigured } from '../lib/supabaseClient'

import { AuthLayout } from '../components/AuthLayout'
import { Icon } from '../components/Design'

function friendlyAuthMessage(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('email rate limit') || m.includes('sending'))
    return 'We can’t send any more emails right now. Try again in an hour.'
  if (m.includes('not authorized') && m.includes('email'))
    return 'We can’t send email to that address yet.'
  if (m.includes('rate limit')) {
    return 'Too many attempts. Wait a few minutes, then try again.'
  }
  if (m.includes('invalid login credentials'))
    return 'That email and password don’t match. Check both, or reset your password.'
  if (m.includes('email not confirmed'))
    return 'Confirm your email first. We sent you a link when you signed up.'
  if (m.includes('already registered'))
    return 'There’s already an account with that email. Sign in instead.'
  if (m.includes('fetch') || m.includes('network'))
    return 'Couldn’t reach OG Life. Check your connection and try again.'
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
  const form = useSlide<HTMLFormElement>(
    showResetPassword ? 2 : Number(isSignUp),
    18,
  )
  const navigate = useNavigate()
  useEffect(() => {
    document.title =
      (showResetPassword
        ? 'Reset password'
        : isSignUp
          ? 'Create an account'
          : 'Sign in') + ' · OG Life'
  }, [showResetPassword, isSignUp])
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
        <p>We’re having trouble starting up. Please try again later.</p>
      </AuthLayout>
    )
  }

  if (!loading && user && !isGuest(user.id)) {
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
          setError('Enter a display name.')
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
      setError('Something went wrong. Please try again.')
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
        setSuccess(
          'If there’s an account for that email, a reset link is on its way.',
        )
        setEmail('')
      }
    } catch {
      setError('Something went wrong. Please try again.')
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
      <h1>
        {showResetPassword
          ? 'Reset password'
          : isSignUp
            ? 'Create an account'
            : 'Welcome back'}
      </h1>
      <p>
        {showResetPassword
          ? 'Enter your email and we’ll send you a reset link.'
          : isSignUp
            ? 'Create a shared planner for you and your partner.'
            : 'Sign in to your shared planner.'}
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
              <input
                name="username"
                autoComplete="nickname"
                placeholder="Your name"
                required
                maxLength={40}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </span>
          </label>
        )}
        <label>
          Email address
          <span className="input-wrap">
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
              <input
                id="password"
                type={visible ? 'text' : 'password'}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                placeholder={
                  isSignUp ? 'At least 6 characters' : 'Enter your password'
                }
                minLength={isSignUp ? 6 : undefined}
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
        </button>
      </form>
      <div className="auth-switch">
        {!showResetPassword &&
          (isSignUp ? 'Already have an account? ' : 'New to OG Life? ')}
        <button
          className="text-action"
          type="button"
          disabled={busy}
          onClick={() =>
            changeMode(isSignUp || showResetPassword ? 'login' : 'signup')
          }
        >
          {showResetPassword
            ? 'Back to sign in'
            : isSignUp
              ? 'Sign in'
              : 'Create account'}
        </button>
      </div>
    </AuthLayout>
  )
}
