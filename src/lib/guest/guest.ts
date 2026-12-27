import type { User } from '@supabase/supabase-js'
import { createId } from '../id'

/** Somebody who uses OG Life without an account. All they write is only on this device. */
export type Guest = {
  id: string
  since: string
  /** Of the account that they made here and still have to confirm. What they wrote goes
   * to that one by itself. */
  email?: string
}

const KEY = 'og:guest'
const MARK = 'guest-'

/** Where the look that somebody chose is kept, and more like it. See `Preferences`. */
export const choicesKey = (userId: string) => 'og:home:' + userId

/** The id tells, as it is also the writer of all that they write. */
export const isGuest = (userId: string) => userId.startsWith(MARK)

/** The guest of this device, if there is one. */
export function guestHere(): Guest | null {
  try {
    const guest = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return typeof guest?.id === 'string' && isGuest(guest.id) ? guest : null
  } catch {
    return null
  }
}

/** The same, or a new one. */
export function welcomeGuest(): Guest {
  const here = guestHere()
  if (here) return here
  const guest = { id: MARK + createId(), since: new Date().toISOString() }
  try {
    localStorage.setItem(KEY, JSON.stringify(guest))
  } catch {
    /* Nothing can be kept here, so this one is gone with the page. */
  }
  return guest
}

/** A phone can close the app while they look for the email that we sent. */
export function awaitEmail(email: string | undefined) {
  const guest = guestHere()
  if (!guest) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...guest, email }))
  } catch {
    /* There is no room, so they have to type it again. */
  }
}

/** Only an account that was made here is surely of whoever wrote here. Two people can
 * share a device, and what one of them wrote is not for the other. */
export const isMadeHere = (account: { email?: string }, { email }: Guest) =>
  !!email && email.trim().toLowerCase() === account.email?.toLowerCase()

/** The last thing to go, once nothing of theirs is left. */
export const farewell = () => localStorage.removeItem(KEY)

/** In the shape of somebody with an account, so that the books need not know. */
export const asUser = ({ id, since }: Guest): User => ({
  id,
  aud: '',
  created_at: since,
  app_metadata: {},
  user_metadata: {},
  is_anonymous: true,
})

/**
 * Whether somebody with an account has used this device. To them a planner with nothing
 * in it would look like a loss, so they are asked to sign in. Their choices stay when
 * they sign out, which is how it can be told. Up to the end of 2026 there were only
 * accounts, and whoever never chose anything left nothing but the key of heavy.ts.
 */
export function hadAccount() {
  try {
    return Object.keys(localStorage).some(
      (key) =>
        key === 'og:heavy-ends' ||
        (key.startsWith(choicesKey('')) && !key.startsWith(choicesKey(MARK))),
    )
  } catch {
    return false
  }
}

/** For those who never chose anything. */
export function rememberAccount(userId: string) {
  try {
    if (localStorage.getItem(choicesKey(userId)) === null)
      localStorage.setItem(choicesKey(userId), '{}')
  } catch {
    /* There is no room, and most have chosen something. */
  }
}
