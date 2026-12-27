import { BookStage } from './BookStage'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { SpaceProvider } from '../contexts/SpaceProvider'
import type { Arrival } from '../lib/account/goingOn'
import { linkForAnother } from '../lib/account/linkForAnother'
import { useAuth } from '../lib/auth'
import { isGuest } from '../lib/guest/guest'
import { isSupabaseConfigured } from '../lib/supabaseClient'
import { ConfirmedOnly } from './account/ConfirmedOnly'
import { LeftHere } from './LeftHere'

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (!isSupabaseConfigured) {
    return (
      <main className="full-message">
        <h1>OG Life isn’t available</h1>
        {import.meta.env.DEV ? (
          <p>
            Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code>, then
            restart the dev server.
          </p>
        ) : (
          <p>We’re having trouble starting up. Please try again later.</p>
        )}
      </main>
    )
  }

  if (loading) {
    return (
      <main className="full-message" role="status">
        <p>Opening OG Life…</p>
      </main>
    )
  }

  // This is what a link from an email adds that is too old, or was used before.
  const linkFailed = location.hash.includes('error_code=')
  if (!user || (linkFailed && isGuest(user.id))) {
    const from = location.pathname + location.search
    const arrival: Arrival = { from, linkFailed }
    return <Navigate to="/login" replace state={arrival} />
  }

  const planner = (
    <SpaceProvider key={user.id} user={user}>
      <BookStage>
        <Outlet />
      </BookStage>
    </SpaceProvider>
  )
  if (isGuest(user.id)) return planner
  const confirmed = linkForAnother(location.hash, user)
  if (confirmed)
    return <ConfirmedOnly email={confirmed.email} me={user.email} />
  return (
    <LeftHere key={user.id} user={user}>
      {planner}
    </LeftHere>
  )
}
