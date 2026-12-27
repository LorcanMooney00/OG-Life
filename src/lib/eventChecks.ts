import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarEvent } from '../types'
import { everyRow } from './supabaseData'

/** A ticked-off event. `id` is the event id, plus the day if it repeats. */
export type EventTick = { id: string; title: string }

export const tickId = (event: CalendarEvent, ymd: string) =>
  event.recurrence === 'none' ? event.id : event.id + ':' + ymd

function toRow(id: string) {
  const [event_id, occurrence = ''] = id.split(':')
  return { event_id, occurrence }
}

/** Returns null until supabase/event_checks.sql has been run. */
export async function fetchTicks(
  client: SupabaseClient,
): Promise<string[] | null> {
  try {
    const rows = await everyRow<{ event_id: string; occurrence: string }>(
      (from, to) =>
        client
          .from('event_checks')
          .select('event_id,occurrence')
          .order('event_id')
          .order('occurrence')
          .range(from, to),
    )
    return rows.map(({ event_id, occurrence }) =>
      occurrence ? event_id + ':' + occurrence : event_id,
    )
  } catch (error) {
    if (['PGRST205', '42P01'].includes((error as { code: string }).code))
      return null
    throw error
  }
}

async function addTicks(client: SupabaseClient, ids: string[]) {
  const { error } = await client.from('event_checks').upsert(ids.map(toRow), {
    onConflict: 'event_id,occurrence',
    ignoreDuplicates: true,
  })
  return error
}

export async function persistTicks(
  client: SupabaseClient,
  prev: EventTick[],
  next: EventTick[],
) {
  for (const { id } of prev) {
    const { event_id, occurrence } = toRow(id)
    const { error } = await client
      .from('event_checks')
      .delete()
      .eq('event_id', event_id)
      .eq('occurrence', occurrence)
    if (error) throw error
  }
  if (!next.length) return
  const error = await addTicks(
    client,
    next.map((tick) => tick.id),
  )
  // It was deleted by a partner, so there is nothing to tick.
  if (error && !['23503', '42501'].includes(error.code)) throw error
}

/** Share ticks made while they were still kept on one device. */
export async function importTicks(client: SupabaseClient, ids: string[]) {
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100)
    const { data, error } = await client
      .from('calendar_events')
      .select('id')
      .in('id', [...new Set(batch.map((id) => toRow(id).event_id))])
    if (error) throw error
    const known = new Set(data.map((row) => row.id))
    const wanted = batch.filter((id) => known.has(toRow(id).event_id))
    const failure = wanted.length ? await addTicks(client, wanted) : null
    if (failure) throw failure
  }
}
