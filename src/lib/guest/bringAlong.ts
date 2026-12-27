import type { User } from '@supabase/supabase-js'
import { cacheKey } from '../deviceCache'
import { linesOf } from '../notes/lines'
import { nameOf } from '../notes/names'
import { draftKey } from '../notes/saving/device'
import { pagesFor } from '../notes/saving/pages'
import { notesFor } from '../notes/saving/store'
import { outboxKey, type Change } from '../outbox'
import { asTitleAndNotes } from '../reminderWords'
import { outboxFor } from '../sync'
import { choicesKey, farewell, guestHere, type Guest } from './guest'
import { heldFor, kinds } from './held'

// What becomes of a guest's planner when they sign in.

/** Only an account that was made here is surely of whoever wrote here. Two people can
 * share a device, and what one of them wrote is not for the other. */
const isMadeHere = (user: User, { email }: Guest) =>
  !!email && email.trim().toLowerCase() === user.email?.toLowerCase()

const keysWith = (start: string) =>
  Object.keys(localStorage).filter((key) => key.startsWith(start))

/** What was written here without an account, by name. */
export function leftHere(): string[] {
  const guest = guestHere()
  if (!guest) return []
  const { rows } = heldFor(guest.id)
  return [
    ...rows('calendar').map(({ title }) => title),
    ...rows('reminders').map(({ title }) => asTitleAndNotes(title).title),
    ...rows('goals').map(({ title }) => title),
    ...rows('shopping').map(({ name }) => name),
    ...pagesFor(guest.id)
      .snapshot()
      .notes.map(({ body }) => nameOf(linesOf(body))),
  ]
}

/**
 * Gives it all to this account, on screen and on its way to the server. What finds no
 * room on a full device stays here, and is tried again the next time.
 */
export function bringAlong(user: User) {
  const guest = guestHere()
  if (!guest) return
  try {
    moveBooks(guest, user)
    moveRows(guest.id, user.id)
    movePages(guest.id, user.id)
    pagesFor(user.id).catchUp()
    notesFor(user.id).flush()
    moveChoices(guest.id, user.id)
    forgetGuest()
  } catch (error) {
    console.error('Could not bring everything along', error)
  }
}

/** No text has a guest's id in it by chance. */
const asTheirs = (text: string, from: string, to: string) =>
  text.replaceAll(from, to)

function move(key: string, from: string, to: string) {
  const text = localStorage.getItem(key)!
  localStorage.setItem(asTheirs(key, from, to), asTheirs(text, from, to))
  localStorage.removeItem(key)
}

/**
 * The books of an account that was made here open as they were left, until the server has
 * it all. Another one has more than this, and its books open once the server says what.
 * Only what is half-written is nowhere else.
 */
function moveBooks(guest: Guest, user: User) {
  const [space, drafts] = ['space', 'drafts'].map((name) =>
    cacheKey(guest.id, name),
  )
  for (const key of keysWith(cacheKey(guest.id)))
    if (isMadeHere(user, guest) ? key !== space : key === drafts)
      move(key, guest.id, user.id)
    else localStorage.removeItem(key)
}

/** Each by itself, so that one which is refused doesn't take others with it. */
function moveRows(from: string, to: string) {
  const held = heldFor(from)
  const outbox = outboxFor(to)
  for (const kind of kinds) {
    for (const row of held.rows(kind)) {
      const change = JSON.stringify({ kind, prev: [], next: [row] })
      outbox.push(JSON.parse(asTheirs(change, from, to)) as Change)
    }
    // What found no room is only on its way for as long as this page is open.
    if (keysWith(outboxKey(to)).length < outbox.snapshot().pending)
      throw new Error('There is no room for the ' + kind)
    held.drop(kind)
  }
}

/** Not what was torn out: that was thrown away, and one day a partner would find it. */
function movePages(from: string, to: string) {
  const pages = pagesFor(from)
  if (pages.homeless().length) throw new Error('There is no room for the notes')
  const { torn } = pages.snapshot()
  for (const { id } of torn) localStorage.removeItem(draftKey(from) + id)
  for (const key of keysWith(draftKey(from))) move(key, from, to)
}

/** What they chose with their account counts, if they were here before. */
function moveChoices(from: string, to: string) {
  const choices = { ...choicesOf(from), ...choicesOf(to) }
  // There can be a photo in them, and no room for two.
  localStorage.removeItem(choicesKey(from))
  localStorage.setItem(choicesKey(to), JSON.stringify(choices))
}
function choicesOf(userId: string): object {
  try {
    return JSON.parse(localStorage.getItem(choicesKey(userId)) ?? '{}')
  } catch {
    return {}
  }
}

/** Erases it. */
export function forgetGuest() {
  const guest = guestHere()
  if (!guest) return
  pagesFor(guest.id).clear()
  heldFor(guest.id).clear()
  for (const key of Object.keys(localStorage))
    if (key.includes(guest.id)) localStorage.removeItem(key)
  farewell()
}

/**
 * Somebody has signed in. What is here comes along by itself if it can only be theirs.
 * Otherwise they are asked, see LeftHere.tsx.
 */
export function arrive(user: User) {
  const guest = guestHere()
  if (guest && (isMadeHere(user, guest) || !leftHere().length)) bringAlong(user)
}
