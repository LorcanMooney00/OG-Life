import type { SupabaseClient } from '@supabase/supabase-js'
import type { Goal } from '../goals'
import { everyRow } from '../supabaseData'
import { nameOf, toKeep, type Kept } from './album'
import type { StoneOf } from './tasks'

type Row = Kept & { created_by: string }

/**
 * Puts what has been finished for long enough in the album for good, and gives all
 * that is in it. Each person keeps a copy, and of two that differ the older one counts.
 */
export async function keepPictures(
  client: SupabaseClient,
  me: string,
  goals: Goal[],
  today: Date,
  stoneOf: StoneOf,
): Promise<Kept[]> {
  const rows = await everyRow<Row>((from, to) =>
    client
      .from('album_pictures')
      .select('created_by,kind,page,picture')
      .order('kept_at')
      .order('created_by')
      .order('kind')
      .order('page')
      .range(from, to),
  )
  const all = new Map<string, Kept>()
  for (const { kind, page, picture } of rows) {
    const one = { kind, page, picture } as Kept
    if (!all.has(nameOf(one))) all.set(nameOf(one), one)
  }
  const mine = rows.filter((row) => row.created_by === me)
  const missing = toKeep(goals, today, stoneOf, mine).map(
    (one) => all.get(nameOf(one)) ?? one,
  )
  if (missing.length) {
    const { error } = await client.from('album_pictures').upsert(missing, {
      onConflict: 'created_by,kind,page',
      ignoreDuplicates: true,
    })
    if (error) throw error
  }
  for (const one of missing) all.set(nameOf(one), one)
  return [...all.values()]
}
