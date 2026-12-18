import { useState } from 'react'
import { AppearancePicker } from '../components/AppearancePicker'
import { AppHeader } from '../components/AppHeader'
import { Icon } from '../components/Design'
import { useInstallPrompt } from '../contexts/InstallPromptContext'
import { signOut, updateUsername, useAuth } from '../lib/auth'
import { ProfilePhoto, Partners, Customize } from '../components/Personalize'
import { NotificationSettings } from '../components/NotificationSettings'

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
      <div className="mist-sky" aria-hidden="true" />
      <AppHeader
        screen="settings"
        name={currentUsername || user?.email || ''}
      />
      <main className="app-scroll">
        <div className="workspace">
          <div className="page-title">
            <span className="icon-tile">
              <Icon name="person" />
            </span>
            <h1>Account</h1>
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
              <h2>Personalise Home</h2>
              <Customize />
            </section>
            <AppearancePicker />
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
