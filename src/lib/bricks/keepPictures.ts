import type { SupabaseClient } from '@supabase/supabase-js'
import type { Goal } from '../goals'
import { fetchGoals } from '../goalsData'
import type { Person } from '../space'
import { everyRow } from '../supabaseData'
import { nameOf, toKeep, type Kept } from './album'
import { myStone, stonesFor } from './stones'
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
  for (const one of toKeep(goals, today, stoneOf, [...all.values()]))
    all.set(nameOf(one), one)
  const mine = new Set(
    rows.filter((row) => row.created_by === me).map((row) => nameOf(row)),
  )
  // Signed, so that they are refused if somebody else has signed in meanwhile.
  const missing = [...all.values()]
    .filter((one) => !mine.has(nameOf(one)))
    .map((one) => ({ ...one, created_by: me }))
  if (missing.length) {
    const { error } = await client.from('album_pictures').upsert(missing, {
      onConflict: 'created_by,kind,page',
      ignoreDuplicates: true,
    })
    if (error) throw error
  }
  return [...all.values()]
}

/**
 * The same with the goals and the birthstones as they are at this moment. Those on
 * screen can be days old where the app was left open, and this is for good. If there
 * is nothing to add, it only looks at what others have added.
 */
export async function keepFromServer(
  client: SupabaseClient,
  me: Person,
  partner: Person | undefined,
  today: Date,
  hasMore: boolean,
) {
  if (!hasMore) {
    const stoneOf = stonesFor(me.id, myStone(me, partner))
    return keepPictures(client, me.id, [], today, stoneOf)
  }
  const [goals, people] = await Promise.all([
    fetchGoals(client),
    client.from('user_profiles').select('id,stone'),
  ])
  if (people.error) throw people.error
  const now = (person: Person): Person => ({
    ...person,
    stone: people.data.find(({ id }) => id === person.id)?.stone,
  })
  const stone = myStone(now(me), partner && now(partner))
  return keepPictures(client, me.id, goals, today, stonesFor(me.id, stone))
}
