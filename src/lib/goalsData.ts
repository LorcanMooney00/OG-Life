import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, toYmd } from './date'
import { alertOn } from './goalAlert'
import type { Goal } from './goals'
import { addRows, changedFields, everyRow, removeRows } from './supabaseData'

type Check = { occurrence: string; skipped: boolean; together: boolean }
type SavedCheck = Check & { checked_by: string | null; checked_at: string }
type Row = {
  id: string
  created_by: string
  title: string
  shared: boolean
  kind: Goal['kind']
  starts_on: string
  repeat: Goal['repeat']
  ends_on: string | null
  alert_minutes: number | null
  position: number
  goal_checks: SavedCheck[]
}

/** A year of ticks for what comes round every day. */
const MAX_CHECKS = 400

const daysOf = (checks: Check[], skipped: boolean) =>
  checks.filter((c) => c.skipped === skipped).map((c) => c.occurrence)

const handsOf = (checks: SavedCheck[]): Goal['hands'] =>
  Object.fromEntries(
    checks
      .filter(({ skipped }) => !skipped)
      .map(({ occurrence, checked_by, checked_at, together }) => [
        occurrence,
        // Written as this phone writes it, so that the two can be compared.
        { by: checked_by, at: new Date(checked_at).toISOString(), together },
      ]),
  )

/** All but what came once over a year ago, or the list would only ever grow. */
export async function fetchGoals(client: SupabaseClient): Promise<Goal[]> {
  const latest = { referencedTable: 'goal_checks' }
  const yearAgo = toYmd(addDays(new Date(), -365))
  const rows = await everyRow<Row>((from, to) =>
    client
      .from('goals')
      .select(
        '*,goal_checks(occurrence,skipped,together,checked_by,checked_at)',
      )
      .or('repeat.neq.once,kind.eq.aim,starts_on.gte.' + yearAgo)
      .order('id')
      .order('occurrence', { ...latest, ascending: false })
      .limit(MAX_CHECKS, latest)
      .range(from, to),
  )
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    creator: row.created_by,
    shared: row.shared,
    kind: row.kind,
    start: row.starts_on,
    repeat: row.repeat,
    until: row.ends_on,
    alert: alertOn(row.kind, row.alert_minutes),
    position: row.position,
    done: daysOf(row.goal_checks, false),
    skipped: daysOf(row.goal_checks, true),
    hands: handsOf(row.goal_checks),
  }))
}

const details = (goal: Goal) => ({
  title: goal.title,
  shared: goal.shared,
  alert_minutes: goal.alert,
  position: goal.position,
})
/** One decision. Half of one and half of another could be on no page at all. */
const when = (goal: Goal) => ({
  kind: goal.kind,
  starts_on: goal.start,
  repeat: goal.repeat,
  ends_on: goal.until,
})

function changedRow(was: Goal, goal: Goal) {
  const moved = Object.keys(changedFields(when(was), when(goal))).length > 0
  return {
    ...changedFields(details(was), details(goal)),
    ...(moved && when(goal)),
    // The server may still have one for a day that this kind doesn't have.
    ...(was.kind !== goal.kind && { alert_minutes: goal.alert }),
  }
}

/** Of the ticks that stay, those that are now said to be together or no longer. */
async function saveTogether(client: SupabaseClient, was: Goal, goal: Goal) {
  for (const day of goal.done) {
    const together = goal.hands?.[day]?.together
    // Not known for what an older copy of the app has left on this phone.
    if (together === undefined || !was.done.includes(day)) continue
    if (together === !!was.hands?.[day]?.together) continue
    // It finds nothing if a partner has taken the tick back in the meantime.
    const { error } = await client
      .from('goal_checks')
      .update({ together })
      .eq('goal_id', goal.id)
      .eq('occurrence', day)
      .eq('skipped', false)
    if (error) throw error
  }
}

/**
 * Sends only what this person changed, tick by tick, so that what a partner did
 * to the same goal in the meantime is kept.
 */
export async function persistGoals(
  client: SupabaseClient,
  prev: Goal[],
  next: Goal[],
) {
  const before = new Map(prev.map((goal) => [goal.id, goal]))
  const kept = new Set(next.map(({ id }) => id))
  await removeRows(
    client,
    'goals',
    [...before.keys()].filter((id) => !kept.has(id)),
  )
  await addRows(
    client,
    'goals',
    next
      .filter(({ id }) => !before.has(id))
      .map((goal) => ({ id: goal.id, ...details(goal), ...when(goal) })),
    'id',
  )

  const added: object[] = []
  for (const goal of next) {
    const was = before.get(goal.id)
    const changes = was ? changedRow(was, goal) : {}
    if (Object.keys(changes).length) {
      const { error } = await client
        .from('goals')
        .update(changes)
        .eq('id', goal.id)
      if (error) throw error
    }
    // It starts afresh, also without the ticks that are too old to be loaded. A
    // partner may just have ticked the one day that is left.
    const wasSeries = was && was.repeat !== 'once'
    if (wasSeries && goal.repeat === 'once' && !goal.done.length) {
      const all = client.from('goal_checks').delete().eq('goal_id', goal.id)
      const { error } = await (goal.kind === 'aim'
        ? all
        : all.or(`occurrence.neq.${goal.start},skipped.is.true`))
      if (error) throw error
    }
    for (const list of ['done', 'skipped'] as const) {
      const skipped = list === 'skipped'
      const had = was?.[list] ?? []
      const lost = had.filter((day) => !goal[list].includes(day))
      if (lost.length) {
        // Not what a partner has said about the same day in the meantime.
        const { error } = await client
          .from('goal_checks')
          .delete()
          .eq('goal_id', goal.id)
          .eq('skipped', skipped)
          .in('occurrence', lost)
        if (error) throw error
      }
      for (const occurrence of goal[list])
        if (!had.includes(occurrence)) {
          const hand = skipped ? undefined : goal.hands?.[occurrence]
          added.push({
            ...{ goal_id: goal.id, occurrence, skipped },
            together: !!hand?.together,
            // For a tick that has moved. Without it, it is this person, now.
            checked_by: hand?.by ?? null,
            checked_at: hand?.at ?? null,
          })
        }
    }
    if (was) await saveTogether(client, was, goal)
  }
  try {
    await addRows(client, 'goal_checks', added, 'goal_id,occurrence')
  } catch (error) {
    // Erased or taken back by a partner, so there is nothing left to tick.
    if (!['23503', '42501'].includes((error as { code: string }).code))
      throw error
  }
}
