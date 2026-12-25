import type { Stone } from './bricks/stones'
import { readCache, writeCache } from './deviceCache'
import { reminderOf, type Row } from './remindersData'
import type { Activity, Invitation, Person } from './space'
import type { Versions } from './versions'

/** Who shares this space, and what they did lately. */
export type SpaceData = {
  partners: Person[]
  avatar?: string
  stone?: Stone | null
  activity: Activity[]
  invites: Invitation[]
  ready: boolean
  online: boolean
  /** What the server called each list when it was loaded. */
  versions?: Versions
}
/** The version of the app before this one kept notes and reminders here as well. */
type Before = { entries?: Row[] }

export function savedSpace(userId: string) {
  const saved = readCache<SpaceData & Before>(userId, 'space')
  delete saved?.entries
  return saved
}

/**
 * A phone that goes back to the version before this one can't open it without
 * `entries`. They are empty and have no version, so that it loads them then.
 */
export const saveSpace = (userId: string, data: SpaceData) =>
  writeCache(userId, 'space', {
    ...data,
    entries: [],
    versions: { ...data.versions, notes: undefined },
  })

/** What the version before knew, for a first start of this one without a signal. */
export function remindersBefore(userId: string) {
  const rows = readCache<Before>(userId, 'space')?.entries
  if (!rows?.length) return null
  return { rows: rows.filter(({ due_at }) => due_at).map(reminderOf) }
}
