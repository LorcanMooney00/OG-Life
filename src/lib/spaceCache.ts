import { readCache, writeCache } from './deviceCache'
import { reminderOf, type Row } from './remindersData'
import type { Activity, Invitation, Person } from './space'
import type { Versions } from './versions'

/** Who shares this space, and what they did lately. */
export type SpaceData = {
  partners: Person[]
  avatar?: string
  activity: Activity[]
  invites: Invitation[]
  ready: boolean
  online: boolean
  /** What the server called each list when it was loaded. */
  versions?: Versions
}
/** The version of the app before this one kept notes and reminders in here. */
type Before = { entries?: Row[] }

export function savedSpace(userId: string) {
  const saved = readCache<SpaceData & Before>(userId, 'space')
  delete saved?.entries
  return saved
}

/**
 * That version can't open without a list of them, if this phone ever goes back
 * to it. Not knowing which version of the list it is, it loads it then.
 */
export const saveSpace = (userId: string, data: SpaceData) =>
  writeCache(userId, 'space', {
    ...data,
    entries: [],
    versions: { ...data.versions, notes: undefined },
  })

/** What it knew of them, for when this one first starts without a signal. */
export function remindersBefore(userId: string) {
  const rows = readCache<Before>(userId, 'space')?.entries
  if (!rows?.length) return null
  return { rows: rows.filter(({ due_at }) => due_at).map(reminderOf) }
}
