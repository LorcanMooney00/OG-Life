import type { User } from '@supabase/supabase-js'

// What becomes of a guest's planner when they sign in.

/** What was written here without an account, by name. */
export function leftHere(): string[] {
  return []
}

/** Gives it all to this account, on screen and on its way to the server. */
export function bringAlong(user: User) {
  void user
}

/** Erases it. */
export function forgetGuest() {}

/**
 * Somebody has signed in. What is here comes along by itself if it can only be theirs,
 * because the account is no older than it. Otherwise they are asked.
 */
export function arrive(user: User) {
  void user
}
