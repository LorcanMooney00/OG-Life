import { useState } from 'react'
import { signOut, useAuth } from '../lib/auth'
import { notesFor } from '../lib/notes/saving/store'
import { outboxFor } from '../lib/sync'
import { Sheet, SheetClose } from './Design'

/** Signs out, and asks first if something would be lost by it. */
export function SignOut() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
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
    <>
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
    </>
  )
}
