import { createContext, useContext } from 'react'
import type { CalendarEvent } from '../types'
import type { Stone } from './bricks/stones'
import type { BookId, Cover, Hand, Paper } from './notebooks'
import type { AisleId } from './shopping/aisles'

export type Person = {
  id: string
  name: string
  avatar?: string | null
  /** Null until it is known. See `myStone`. */
  stone?: Stone | null
}
export type Activity = {
  id: string
  actor: string
  action: string
  subject: string
  created_at: string
}
export type Invitation = { other_id: string; email: string; incoming: boolean }
export type Preferences = {
  accent: 'iris' | 'forest' | 'ocean' | 'plum' | 'clay'
  wallpaper: string
  title: string
  onboarded: boolean
  showActivity: boolean
  showShopping: boolean
  /** Ticks made before they could be shared. Uploaded, then removed. */
  checkedEvents?: Record<string, boolean>
  /** A note pinned here before both could have it at the front. Moved, then removed. */
  pinnedNote?: string
  /** It has been said where the reminders are now. */
  remindersMoved?: boolean
  markedDay: string
  /** The aisles in the order this person walks their shop. */
  aisleOrder?: AisleId[]
  books?: Partial<Record<BookId, Cover>>
  hand?: Hand
  paper?: Paper
}
export const defaults: Preferences = {
  accent: 'forest',
  wallpaper: '',
  title: '',
  onboarded: false,
  showActivity: true,
  showShopping: true,
  markedDay: '',
}
export function localPrefs(id: string): Preferences {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem('og:home:' + id) ?? '{}'),
    }
  } catch {
    return defaults
  }
}
export type Space = {
  me: Person
  partners: Person[]
  invites: Invitation[]
  activity: Activity[]
  ready: boolean
  online: boolean
  error: string
  /** After saving something, ask for a `fresh` look. */
  refresh: (fresh?: boolean) => Promise<void>
  refreshActivity: () => Promise<void>
  prefs: Preferences
  /** Returns false when this device could not store the change. */
  customize: (changes: Partial<Preferences>) => boolean
  /** Ids of ticked-off events. See tickId. */
  ticks: ReadonlySet<string>
  ticksShared: boolean
  setTicked: (ids: string[], title: string, ticked: boolean) => void
}
export const SpaceContext = createContext<Space | null>(null)
export function useSpace() {
  const value = useContext(SpaceContext)
  if (!value) throw new Error('Missing space provider')
  return value
}
export function attendee(event: CalendarEvent, space: Space) {
  return !event.assignedTo
    ? 'Together'
    : event.assignedTo === space.me.id
      ? 'You'
      : (space.partners.find((p) => p.id === event.assignedTo)?.name ??
        'Partner')
}
export function ownerTone(event: CalendarEvent, space: Space) {
  return !event.assignedTo
    ? 'together'
    : event.assignedTo === space.me.id
      ? 'self'
      : 'partner'
}
export function relativeTime(iso: string, now: Date) {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes + 'm ago'
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago'
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })
}
