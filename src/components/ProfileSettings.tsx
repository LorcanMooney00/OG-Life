import { useState, type CSSProperties } from 'react'
import { updateUsername, useAuth } from '../lib/auth'
import { ProfilePhoto } from './Personalize'

/** Whose notebook this is, as their partner sees it too. */
export function ProfileSettings() {
  const { user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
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

  return (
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
  )
}
