import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AboutLink } from '../components/account/AboutLink'
import { CheckEmail } from '../components/account/CheckEmail'
import { Intro } from '../components/account/Intro'
import { PageHeading } from '../components/account/PageHeading'
import { PasswordField } from '../components/account/PasswordField'
import { WithoutAccount } from '../components/account/WithoutAccount'
import { AuthLayout } from '../components/AuthLayout'
import { useSlide } from '../hooks/useMotion'
import { inPlainWords, isUnconfirmed } from '../lib/account/answers'
import { goingOnTo, type Arrival } from '../lib/account/goingOn'
import { resetPassword, signIn, signUp, useAuth } from '../lib/auth'
import { awaitEmail, guestHere, isGuest } from '../lib/guest/guest'
import { isSupabaseConfigured } from '../lib/supabaseClient'

const headings = {
  login: 'Welcome back',
  signup: 'Create an account',
  reset: 'Reset password',
  waiting: 'Check your email',
}
type Page = keyof typeof headings
const pages = Object.keys(headings)

/** On a phone the ways on would be below the edge of the screen otherwise. */
const showWithFoot = (words: HTMLElement | null) =>
  words?.scrollIntoView({ block: 'center' })

export default function LoginPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const arrival = useLocation().state as Arrival
  const destination = goingOnTo(arrival?.from)
  /** The email of an account that was made here and still has to be confirmed. */
  const [unconfirmed, setUnconfirmed] = useState(() => guestHere()?.email)
  const [page, setPage] = useState<Page>(
    arrival?.create && !unconfirmed ? 'signup' : 'login',
  )
  const isSignUp = page === 'signup'
  const showResetPassword = page === 'reset'
  const [email, setEmail] = useState(unconfirmed ?? '')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useSlide<HTMLFormElement>(pages.indexOf(page), 18)
  useEffect(() => {
    document.title =
      (page === 'login' ? 'Sign in' : headings[page]) + ' · OG Life'
  }, [page])
  /** A link from an email led here and didn't work. That is said once, and not again when
   * the page is loaded anew. */
  const [linkFailed, setLinkFailed] = useState(!!arrival?.linkFailed)
  useEffect(() => {
    if (arrival?.linkFailed)
      navigate('/login', { replace: true, state: { from: arrival.from } })
  }, [arrival, navigate])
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

  const turnTo = (next: Page) => {
    setPage(next)
    setPassword('')
    setSuccess(null)
    setError(null)
    setLinkFailed(false)
  }

  /** The account is there, and opens once the link in our email has been opened. */
  const waitForLink = () => {
    setUnconfirmed(email)
    setPage('waiting')
  }

  const startOver = () => {
    awaitEmail(undefined)
    setUnconfirmed(undefined)
    turnTo('signup')
    // Only the address was wrong.
    setPassword(password)
  }

  const createAccount = async () => {
    const name = username.trim()
    if (!name) return setError('Enter a display name.')
    // Before the account is there, as what was written here goes to this one by itself.
    awaitEmail(email)
    const { data, error: authError } = await signUp(
      email,
      password,
      name,
      destination,
    )
    const isMade = !authError && data?.user?.identities?.length !== 0
    if (!isMade) awaitEmail(undefined)
    if (authError) {
      setError(inPlainWords(authError.message))
    } else if (data?.session) {
      navigate(destination, { replace: true })
    } else if (!isMade) {
      // This is all that the service says, and it doesn't send an email.
      turnTo('login')
      setError(inPlainWords('already registered'))
    } else {
      waitForLink()
    }
  }

  const enter = async () => {
    const { error: authError } = await signIn(email, password)
    if (!authError) navigate(destination, { replace: true })
    else if (isUnconfirmed(authError.message)) waitForLink()
    else setError(inPlainWords(authError.message))
  }

  const sendReset = async () => {
    const { success: ok, error: resetError } = await resetPassword(email)
    if (!ok && resetError) return setError(inPlainWords(resetError))
    setSuccess(
      'If there’s an account for that email, a reset link is on its way.',
    )
    setEmail('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authActionLock.current) return
    authActionLock.current = true
    setError(null)
    setSuccess(null)
    setBusy(true)
    try {
      await (isSignUp
        ? createAccount()
        : showResetPassword
          ? sendReset()
          : enter())
    } catch {
      awaitEmail(unconfirmed)
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
      authActionLock.current = false
    }
  }

  return (
    <AuthLayout>
      <PageHeading>{headings[page]}</PageHeading>
      {page === 'waiting' ? (
        <CheckEmail
          email={email}
          password={password}
          onWrongPassword={() => {
            turnTo('login')
            setError(
              'You’ve signed up with that email before, with another password. Use that one, or reset it.',
            )
          }}
        />
      ) : (
        <>
          <Intro
            page={page}
            why={arrival?.why}
            linkFailed={linkFailed}
            unconfirmed={unconfirmed}
          />
          <form ref={form} className="form-stack" onSubmit={handleSubmit}>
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
              <PasswordField
                key={page}
                value={password}
                busy={busy}
                onChange={setPassword}
                onForgot={isSignUp ? undefined : () => turnTo('reset')}
              />
            )}
            {error && (
              <p className="notice error" role="alert" ref={showWithFoot}>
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
        </>
      )}
      {unconfirmed && !isSignUp && !showResetPassword ? (
        <AboutLink
          email={unconfirmed}
          place={destination}
          onOther={startOver}
        />
      ) : (
        <div className="auth-switch" key={page}>
          {!showResetPassword &&
            (isSignUp ? 'Already have an account? ' : 'New to OG Life? ')}
          <button
            className="text-action"
            type="button"
            disabled={busy}
            onClick={() =>
              turnTo(isSignUp || showResetPassword ? 'login' : 'signup')
            }
          >
            {showResetPassword
              ? 'Back to sign in'
              : isSignUp
                ? 'Sign in'
                : 'Create account'}
          </button>
        </div>
      )}
      <WithoutAccount />
    </AuthLayout>
  )
}
