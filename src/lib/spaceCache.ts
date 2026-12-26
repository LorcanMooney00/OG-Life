import type { Stone } from './bricks/stones'
import { readCache, writeCache } from './deviceCache'
import { reminderOf, type Row } from './remindersData'
import type { Invitation, Person } from './space'
import type { Versions } from './versions'

/** Who shares this space. */
export type SpaceData = {
  partners: Person[]
  avatar?: string
  stone?: Stone | null
  invites: Invitation[]
  ready: boolean
  online: boolean
  /** What the server called each list when it was loaded. */
  versions?: Versions
}
/** Earlier versions of the app kept notes, reminders and who did what here as well. */
type Before = { entries?: Row[]; activity?: unknown[] }

export function savedSpace(userId: string) {
  const saved = readCache<SpaceData & Before>(userId, 'space')
  delete saved?.entries
  delete saved?.activity
  return saved
}

/**
 * A phone that goes back to an earlier version can't open it without these lists. They
 * are empty and have no version, so that it loads them then.
 */
export const saveSpace = (userId: string, data: SpaceData) =>
  writeCache(userId, 'space', {
    ...data,
    entries: [],
    activity: [],
    versions: { ...data.versions, notes: undefined, activity: undefined },
  })

/** What an earlier version knew, for a first start of this one without a signal. */
export function remindersBefore(userId: string) {
  const rows = readCache<Before>(userId, 'space')?.entries
  if (!rows?.length) return null
  return { rows: rows.filter(({ due_at }) => due_at).map(reminderOf) }
}
