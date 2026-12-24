import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, toYmd } from './date'
import { alertOn } from './goalAlert'
import type { Goal } from './goals'
import { changedFields, everyRow, MAX_INSERT, removeRows } from './supabaseData'

type Check = { occurrence: string; skipped: boolean }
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
  goal_checks: Check[]
}

/** A year of ticks for what comes round every day. */
const MAX_CHECKS = 400

const daysOf = (checks: Check[], skipped: boolean) =>
  checks.filter((c) => c.skipped === skipped).map((c) => c.occurrence)

/** All but what came once over a year ago, or the list would only ever grow. */
export async function fetchGoals(client: SupabaseClient): Promise<Goal[]> {
  const latest = { referencedTable: 'goal_checks' }
  const yearAgo = toYmd(addDays(new Date(), -365))
  const rows = await everyRow<Row>((from, to) =>
    client
      .from('goals')
      .select('*,goal_checks(occurrence,skipped)')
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

/** Rows that are there already were saved by an attempt that lost its reply. */
async function addRows(
  client: SupabaseClient,
  table: 'goals' | 'goal_checks',
  rows: object[],
  onConflict: string,
) {
  for (let i = 0; i < rows.length; i += MAX_INSERT) {
    const { error } = await client
      .from(table)
      .upsert(rows.slice(i, i + MAX_INSERT), {
        onConflict,
        ignoreDuplicates: true,
      })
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

  const added: (Check & { goal_id: string })[] = []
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
        if (!had.includes(occurrence))
          added.push({ goal_id: goal.id, occurrence, skipped })
    }
  }
  try {
    await addRows(client, 'goal_checks', added, 'goal_id,occurrence')
  } catch (error) {
    // Erased or taken back by a partner, so there is nothing left to tick.
    if (!['23503', '42501'].includes((error as { code: string }).code))
      throw error
  }
}
