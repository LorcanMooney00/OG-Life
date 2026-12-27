import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  display,
  iphoneOnly,
  nativeDisplay,
  observeFullscreen,
  onHomeScreen,
  setBrowserFullscreen,
} from '../lib/fullscreen'
import { AppearancePicker } from '../components/AppearancePicker'
import { AppHeader } from '../components/AppHeader'
import { useInstallPrompt } from '../contexts/InstallPromptContext'
import { signOut, updateUsername, useAuth } from '../lib/auth'
import { notesFor } from '../lib/notes/saving/store'
import { outboxFor } from '../lib/sync'
import { Sheet, SheetClose } from '../components/Design'
import { ProfilePhoto, Partners, Customize } from '../components/Personalize'
import { HomeScreenSteps } from '../components/HomeScreenSteps'
import { NotebookStudio } from '../components/NotebookStudio'
import { NotificationSettings } from '../components/NotificationSettings'

function fullScreenHint() {
  if (nativeDisplay)
    return 'OG Life hides the system bars. Swipe from the edge to see them for a moment.'
  if (!/Android/.test(navigator.userAgent))
    return 'Fills the screen until you leave it. Your browser shows a short message each time.'
  if (matchMedia('(display-mode: standalone)').matches)
    return 'Your phone will soon update this copy to open full screen by itself. To have that now, remove OG Life from your phone and install it again. Until then, your browser shows a short message each time.'
  return 'Your browser shows a short message each time. Install OG Life to have it open full screen by itself.'
}

function FullScreenSetting() {
  const [active, setActive] = useState(() => !!document.fullscreenElement)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(nativeDisplay)

  useEffect(() => {
    if (nativeDisplay) {
      display
        .getMode()
        .then(({ enabled }) => setActive(enabled))
        .catch(() => setFailed(true))
        .finally(() => setBusy(false))
      return
    }
    return observeFullscreen(() => setActive(!!document.fullscreenElement))
  }, [])

  if (iphoneOnly)
    return (
      <section className="panel settings-card">
        <h2>Full screen</h2>
        {onHomeScreen ? (
          <p>
            OG Life is open from your Home Screen, which is as full as an iPhone
            allows. The clock and battery always stay at the top.
          </p>
        ) : (
          <HomeScreenSteps />
        )}
      </section>
    )
  if (
    !nativeDisplay &&
    (!document.fullscreenEnabled ||
      (!active && matchMedia('(display-mode: fullscreen)').matches))
  )
    return null

  async function toggle(enabled: boolean) {
    setFailed(false)
    setBusy(true)
    try {
      if (nativeDisplay) {
        await display.setMode({ enabled })
        setActive(enabled)
      } else {
        await setBrowserFullscreen(enabled)
        setActive(!!document.fullscreenElement)
      }
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel settings-card">
      <h2>Full screen</h2>
      <p>{fullScreenHint()}</p>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        onClick={() => void toggle(!active)}
      >
        {active ? 'Turn off full screen' : 'Turn on full screen'}
      </button>
      {failed && (
        <p role="alert">Couldn’t switch display modes on this device.</p>
      )}
    </section>
  )
}

const sections = [
  ['profile', 'Profile'],
  ['partner', 'Partner'],
  ['notebooks', 'Notebooks'],
  ['overview', 'Overview page'],
  ['appearance', 'Appearance'],
  ['notifications', 'Notifications'],
] as const

export default function SettingsPage() {
  const { hash, search, key } = useLocation()
  useEffect(() => {
    // A link from an email has it behind the `?`, and something else behind the #.
    const [section] = [hash, search]
      .map((place) => document.getElementById(place.slice(1)))
      .filter(Boolean)
    section?.scrollIntoView()
  }, [hash, search, key])
  const { user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const currentUsername =
    (user?.user_metadata?.username as string | undefined)?.trim() ?? ''
  // SettingsPage is gated behind RequireAuth so `user` is already loaded on
  // first render. Initialise the input from the session lazily — we don’t want
  // to call setState in an effect just to sync with a derived value (lint
  // rule react-hooks/set-state-in-effect would also reject that pattern).
  const [username, setUsername] = useState(currentUsername)
  const [savedUsernameSeed, setSavedUsernameSeed] = useState(currentUsername)
  if (currentUsername !== savedUsernameSeed) {
    // Auth fired USER_UPDATED (e.g. another tab saved a new name). Snap the
    // input to the latest server value the moment we notice during render.
    setSavedUsernameSeed(currentUsername)
    setUsername(currentUsername)
  }
  const [savingUsername, setSavingUsername] = useState(false)
  const {
    deferred: deferredInstall,
    installMessage,
    promptInstall,
    clearInstallMessage,
  } = useInstallPrompt()

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = username.trim()
    setSavingUsername(true)
    setError(null)
    setMessage(null)
    const result = await updateUsername(trimmed)
    if (!result.success) {
      setError(result.error ?? 'Couldn’t update your display name.')
    } else {
      setMessage('Display name updated.')
    }
    setSavingUsername(false)
  }

  const [unsent, setUnsent] = useState(0)
  const handleSignOut = async (force = false) => {
    setBusy(true)
    setSignOutError(false)
    try {
      if (user && !force) {
        const outbox = outboxFor(user.id)
        const notes = notesFor(user.id)
        notes.flush()
        // Give anything still on its way a moment to arrive.
        await Promise.race([
          outbox.flush(true),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ])
        // A page that was refused is only here, and nothing is on its way.
        const only = notes.snapshot().unsent.filter((id) => !outbox.holds(id))
        const left = outbox.snapshot().pending + only.length
        if (left) {
          setUnsent(left)
          return
        }
      }
      const { error } = await signOut()
      if (error) setSignOutError(true)
    } catch {
      setSignOutError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-frame">
      <AppHeader screen="settings" />
      <main className="app-scroll">
        <div className="workspace settings-book">
          <div className="page-title">
            <h1>Settings</h1>
          </div>
          <nav className="settings-jump" aria-label="Settings sections">
            {sections.map(([id, label]) => (
              <Link key={id} to={'#' + id} replace>
                {label}
              </Link>
            ))}
          </nav>
          <div className="settings-grid">
            <section className="panel settings-card">
              <h2 id="profile">Your profile</h2>
              <div className="bookplate">
                <ProfilePhoto />
                <p className="belongs-to">This notebook belongs to</p>
                <form className="form-stack" onSubmit={handleSaveUsername}>
                  <label>
                    Display name
                    <input
                      autoComplete="nickname"
                      maxLength={40}
                      placeholder="Your name"
                      style={{ '--letters': username.length } as CSSProperties}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value)
                        setMessage(null)
                      }}
                    />
                  </label>
                  <button
                    className="primary"
                    disabled={
                      savingUsername ||
                      !username.trim() ||
                      username.trim() === currentUsername
                    }
                  >
                    {savingUsername ? 'Saving…' : 'Save name'}
                  </button>
                  {message && (
                    <p className="notice" role="status">
                      {message}
                    </p>
                  )}
                  {error && (
                    <p className="notice error" role="alert">
                      {error}
                    </p>
                  )}
                </form>
                <p>{user?.email}</p>
              </div>
            </section>
            <section className="panel settings-card">
              <h2 id="partner">Your partner</h2>
              <Partners />
            </section>
            <section className="panel settings-card studio-card">
              <h2 id="notebooks">Your notebooks</h2>
              <NotebookStudio />
            </section>
            <section className="panel settings-card">
              <h2 id="overview">Personalise Overview</h2>
              <Customize />
            </section>
            <AppearancePicker />
            <FullScreenSetting />
            {user && <NotificationSettings userId={user.id} />}
            {!iphoneOnly && (
              <section className="panel settings-card">
                <h2>Home screen</h2>
                {deferredInstall ? (
                  <button
                    className="secondary"
                    onClick={() => void promptInstall()}
                  >
                    Install OG Life
                  </button>
                ) : (
                  <p>
                    On iPad, tap Share, then Add to Home Screen. On Android,
                    choose Install app or Add to Home screen from your browser
                    menu.
                  </p>
                )}
                {installMessage && (
                  <p className="notice">
                    {installMessage}{' '}
                    <button
                      className="text-action"
                      onClick={clearInstallMessage}
                    >
                      Dismiss
                    </button>
                  </p>
                )}
              </section>
            )}
          </div>
          <button
            className="danger sign-out"
            disabled={busy}
            onClick={() => void handleSignOut()}
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
          {signOutError && (
            <p className="notice error" role="alert">
              Couldn’t sign out. Check your connection and try again.
            </p>
          )}
          {unsent > 0 && (
            <Sheet title="Sign out anyway?" onClose={() => setUnsent(0)}>
              <h2>Sign out anyway?</h2>
              <p className="empty-line">
                {unsent === 1
                  ? '1 change is only on this device and will be lost.'
                  : unsent +
                    ' changes are only on this device and will be lost.'}{' '}
                Connect to the internet or copy {unsent === 1 ? 'it' : 'them'}{' '}
                first.
              </p>
              <div className="field-pair">
                <SheetClose className="secondary">Stay signed in</SheetClose>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void handleSignOut(true)}
                >
                  Sign out
                </button>
              </div>
            </Sheet>
          )}
        </div>
      </main>
    </div>
  )
}
