import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'
import { fromEmailTo } from './account/goingOn'
import { unlinkOneSignalUserForSignOut } from './onesignal'
import { supabase } from './supabaseClient'
import { clearCache } from './deviceCache'
import { pagesFor } from './notes/saving/pages'
import { outboxFor } from './sync'
import { clearWidgetSession } from './widgetBridge'

type AuthContextValue = {
  /** Somebody with an account, or else the guest of this device. See `isGuest`. */
  user: User | null
  loading: boolean
  /** For somebody who had an account here and goes on without one. */
  stayGuest: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Base URL for auth email links (`emailRedirectTo`, password reset).
 * In dev, always use the tab you’re on so a stale `VITE_SITE_URL` from another
 * project doesn’t send confirm/reset links to the wrong host.
 * In production, set `VITE_SITE_URL` to this app’s origin (e.g. Vercel URL).
 */
function siteOrigin() {
  if (import.meta.env.DEV) {
    return window.location.origin
  }
  const fromEnv = import.meta.env.VITE_SITE_URL?.replace(/\/$/, '')
  return fromEnv || window.location.origin
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export async function signIn(email: string, password: string) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase is not configured') }
  }
  return supabase.auth.signInWithPassword({ email, password })
}

/** `place` is where the link in the email leads to. */
export async function signUp(
  email: string,
  password: string,
  username: string,
  place = '/app',
) {
  if (!supabase) {
    return { data: null, error: new Error('Supabase is not configured') }
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: siteOrigin() + fromEmailTo(place),
      data: { username: username.trim() },
    },
  })

  // Do not upsert `user_profiles` here: with "confirm email" enabled there is often
  // no JWT yet, so RLS blocks inserts. `schema.sql` trigger `on_auth_user_created`
  // already creates the row as SECURITY DEFINER, using raw_user_meta_data.username.

  return { data, error }
}

/** The email that confirms a new account, once more. */
export async function sendLinkAgain(email: string, place: string) {
  if (!supabase) {
    return { error: new Error('Supabase is not configured') }
  }
  return supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: siteOrigin() + fromEmailTo(place) },
  })
}

export async function signOut() {
  if (!supabase) {
    return { error: new Error('Supabase is not configured') }
  }
  const { data: sessionData } = await supabase.auth.getSession()
  const uid = sessionData.session?.user?.id
  await unlinkOneSignalUserForSignOut()
  await clearWidgetSession()
  const result = await supabase.auth.signOut({ scope: 'local' })
  if (uid && !result.error) {
    // Leave nothing shared behind for the next person who uses this device. The pages
    // go first, or they would ask the outbox to send them after all.
    pagesFor(uid).clear()
    outboxFor(uid).clear()
    clearCache(uid)
  }
  return result
}

export async function resetPassword(email: string) {
  if (!supabase) {
    return { success: false, error: 'Supabase is not configured' }
  }

  const redirectTo = `${siteOrigin()}/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  })

  if (error) {
    console.error('Error sending password reset email:', error)
    return { success: false, error: error.message }
  }

  return { success: true, error: null }
}

/**
 * Update the user’s display name. Writes to two places:
 *  - `auth.users.raw_user_meta_data.username` — what the Home greeting reads via
 *    `user.user_metadata.username`. Supabase fires `USER_UPDATED` so the session
 *    refreshes automatically.
 *  - `user_profiles.username` — what linked partners see in Settings.
 *
 * The on-auth-user trigger seeds `user_profiles` for new sign-ups, but users
 * created manually in Supabase (no signup metadata) may have a blank username,
 * so we upsert here defensively.
 */
export async function updateUsername(newUsername: string) {
  if (!supabase) {
    return { success: false, error: 'Supabase is not configured' as const }
  }

  const username = newUsername.trim()
  if (!username) {
    return { success: false, error: 'Display name cannot be empty' as const }
  }
  if (username.length > 40) {
    return {
      success: false,
      error: 'Display name must be 40 characters or fewer' as const,
    }
  }

  const { data: authData, error: authErr } = await supabase.auth.updateUser({
    data: { username },
  })
  if (authErr) {
    return { success: false, error: authErr.message }
  }

  const uid = authData.user?.id
  const email = authData.user?.email
  if (uid && email) {
    const { error: profErr } = await supabase
      .from('user_profiles')
      .upsert({ id: uid, email, username }, { onConflict: 'id' })
    if (profErr) {
      // The Home greeting still works (auth metadata is the source of truth),
      // but partners won’t see the new name until the row exists.
      console.error('user_profiles upsert (username)', profErr)
      return {
        success: false,
        error:
          'Your name changed here, but your partner may still see the old one. Save it again in a moment.' as const,
      }
    }
  }

  return { success: true, error: null as null, username }
}

export async function updatePassword(newPassword: string) {
  if (!supabase) {
    return { success: false, error: 'Supabase is not configured' }
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword })

  if (error) {
    console.error('Error updating password:', error)
    return { success: false, error: error.message }
  }

  return { success: true, error: null }
}
