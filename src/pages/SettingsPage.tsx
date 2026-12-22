import { useEffect, useState } from 'react'
import {
  display,
  nativeDisplay,
  prefersFullscreen,
  setBrowserFullscreen,
} from '../lib/fullscreen'
import { AppearancePicker } from '../components/AppearancePicker'
import { AppHeader } from '../components/AppHeader'
import { useInstallPrompt } from '../contexts/InstallPromptContext'
import { signOut, updateUsername, useAuth } from '../lib/auth'
import { ProfilePhoto, Partners, Customize } from '../components/Personalize'
import { NotificationSettings } from '../components/NotificationSettings'

function FullScreenSetting() {
  const [active, setActive] = useState(() => !!document.fullscreenElement)
  const [remembered, setRemembered] = useState(prefersFullscreen)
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
    const sync = () => setActive(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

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
        setRemembered(prefersFullscreen())
        setActive(!!document.fullscreenElement)
      }
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel settings-card" data-display-control="">
      <h2>Full screen</h2>
      <p>
        {nativeDisplay
          ? 'Keep system bars hidden when OG Life reopens. Swipe from the edge to reveal them temporarily.'
          : 'When you reopen OG Life, your first tap restores full screen. Back or Escape exits for this session.'}
      </p>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        onClick={() => void toggle(!active)}
      >
        {active ? 'Exit full screen' : 'Enter full screen'}
      </button>
      {!nativeDisplay && remembered && !active && (
        <button
          className="text-action"
          disabled={busy}
          onClick={() => void toggle(false)}
        >
          Stop restoring full screen
        </button>
      )}
      {failed && (
        <p role="alert">Couldn’t switch display modes on this device.</p>
      )}
    </section>
  )
}

export default function SettingsPage() {
  const { user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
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
    if (trimmed === currentUsername) {
      setMessage('Display name unchanged.')
      return
    }
    setSavingUsername(true)
    setError(null)
    setMessage(null)
    const result = await updateUsername(trimmed)
    if (!result.success) {
      setError(result.error ?? 'Could not update display name')
    } else {
      setMessage('Display name updated.')
    }
    setSavingUsername(false)
  }

  const handleSignOut = async () => {
    setBusy(true)
    await signOut()
    setBusy(false)
  }

  return (
    <div className="app-frame">
      <AppHeader screen="settings" />
      <main className="app-scroll">
        <div className="workspace">
          <div className="page-title">
            <h1>Settings</h1>
          </div>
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
          <div className="settings-grid">
            <section className="panel settings-card">
              <h2>Your profile</h2>
              <ProfilePhoto />
              <p>{user?.email}</p>
              <form className="form-stack" onSubmit={handleSaveUsername}>
                <label>
                  Display name
                  <input
                    autoComplete="nickname"
                    maxLength={40}
                    placeholder="Your name"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  disabled={savingUsername || !username.trim()}
                >
                  {savingUsername ? 'Saving…' : 'Save name'}
                </button>
              </form>
            </section>
            <section className="panel settings-card">
              <h2>Your partner</h2>
              <Partners />
            </section>
            <section className="panel settings-card">
              <h2>Personalise Overview</h2>
              <Customize />
            </section>
            <AppearancePicker />
            <FullScreenSetting />
            {user && <NotificationSettings userId={user.id} />}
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
                  On iPhone, open OG Life in Safari, tap Share, then Add to Home
                  Screen. On Android, choose Install app or Add to Home screen
                  from your browser menu.
                </p>
              )}
              {installMessage && (
                <p className="notice">
                  {installMessage}{' '}
                  <button className="text-action" onClick={clearInstallMessage}>
                    Dismiss
                  </button>
                </p>
              )}
            </section>
          </div>
          <button
            className="danger sign-out"
            disabled={busy}
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
        </div>
      </main>
    </div>
  )
}
