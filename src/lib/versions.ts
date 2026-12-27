import type { SupabaseClient } from '@supabase/supabase-js'
import { isTemporary } from './outbox'

/** The lists that can be loaded separately. The server counts one more, the activity. */
export type Part =
  'calendar' | 'shopping' | 'goals' | 'notes' | 'ticks' | 'people'
export type Versions = Partial<Record<Part, string>>

/**
 * Raise this when a list saved on the device gains or loses a field. Otherwise
 * an old copy would be kept, because the server's rows have not changed. The lists
 * of a guest are never loaded again, so for them a new field has to be optional.
 */
const SAVED_SHAPE = 5

let supported = true
let asking: Promise<Versions | null> | undefined

/**
 * Asks whether anything has changed, so unchanged lists are not downloaded
 * again. Always ask before loading a list: a change made in between is then
 * noticed next time. Null means "load everything", which is also the answer
 * until supabase/usage_limits.sql has been run.
 *
 * Questions asked at the same moment share one request. After saving, ask with
 * `fresh`, because an answer already on its way may be older than the save.
 */
export function askVersions(client: SupabaseClient, fresh = false) {
  if (!supported) return Promise.resolve(null)
  if (asking && !fresh) return asking
  const question = ask(client).finally(() => {
    if (asking === question) asking = undefined
  })
  asking = question
  return question
}

async function ask(client: SupabaseClient): Promise<Versions | null> {
  const { data, error } = await client.rpc('space_version')
  if (error) {
    if (isTemporary(error)) throw error
    if (['PGRST202', '42883'].includes(error.code)) supported = false
    return null
  }
  return Object.fromEntries(
    Object.entries(data ?? {}).map(([part, version]) => [
      part,
      SAVED_SHAPE + ':' + version,
    ]),
  )
}
