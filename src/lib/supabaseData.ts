import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarEvent, ShoppingItem } from '../types'
import { calendarGrid } from './calendarGrid'
import { toYmd } from './date'
import { normalizeQuantity } from './shoppingDisplay'

// `*` keeps the SELECT working when (optional) columns haven’t been added to
// the Supabase project yet — the row mapper reads them defensively. Applies
// to both calendar (`is_anniversary`) and shopping (`sort_order`).
const CAL_SELECT = '*'
const SHOP_SELECT = '*'

/**
 * Tracks whether the running Supabase project has the `sort_order` column.
 * Detected lazily on the first fetch:
 *   - true  → include `sort_order` in inserts/updates and order by it on fetch.
 *   - false → strip it from payloads (drag-to-reorder is a no-op until the
 *             migration in `supabase/migration_shopping_sort_order.sql` is run).
 *   - null  → not yet determined; assume true and let `fetchShoppingItems`
 *             flip the flag if it sees the “column does not exist” error.
 */
let sortOrderSupported: boolean | null = null
/**
 * Same lazy-detect pattern for the `is_anniversary` column on calendar_events.
 * Flipped to false on the first persist that errors with “column does not
 * exist”, after which we strip it from subsequent inserts/updates. (Reads
 * already use `r.is_anniversary ?? false` so SELECTs degrade silently.)
 */
let anniversarySupported: boolean | null = null

/** Postgres SQLSTATE 42703 = `undefined_column`. PostgREST also surfaces this
 * inside `error.message`. */
function isMissingColumnError(
  err: { code?: string; message?: string } | null,
  column: string,
): boolean {
  if (!err) return false
  if (err.code === '42703') return true
  return (
    new RegExp(column).test(err.message ?? '') &&
    /does not exist|could not find/i.test(err.message ?? '')
  )
}

/**
 * Ids are created on the device. If a reply is lost after the row was saved,
 * the retry finds its own row, which means the first attempt worked.
 */
function isAlreadySaved(err: { code?: string } | null) {
  return err?.code === '23505'
}
function isMissingSortOrderError(
  err: { code?: string; message?: string } | null,
) {
  return isMissingColumnError(err, 'sort_order')
}
function isMissingAnniversaryError(
  err: { code?: string; message?: string } | null,
) {
  return isMissingColumnError(err, 'is_anniversary')
}

type CalendarRow = {
  id: string
  created_by: string
  title: string
  notes: string
  event_date: string
  event_time: string | null
  end_time?: string | null
  assigned_to?: string | null
  recurrence: CalendarEvent['recurrence']
  recurrence_end_date: string | null
  /** Optional — present once the user has run migration_yearly_and_anniversary.sql. */
  is_anniversary?: boolean | null
  created_at: string
}

type ShoppingRow = {
  id: string
  created_by: string
  item_name: string
  quantity: string | null
  purchased: boolean
  sort_order: number | null
  created_at: string
}

export function rowToEvent(r: CalendarRow): CalendarEvent {
  return {
    id: r.id,
    title: r.title,
    notes: r.notes,
    eventDate: r.event_date,
    eventTime: r.event_time,
    endTime: r.end_time?.slice(0, 5) ?? null,
    assignedTo: r.assigned_to ?? null,
    creator: r.created_by,
    recurrence: r.recurrence,
    recurrenceEndDate: r.recurrence_end_date,
    isAnniversary: Boolean(r.is_anniversary),
    createdAt: r.created_at,
  }
}

export function rowToShoppingItem(r: ShoppingRow): ShoppingItem {
  return {
    id: r.id,
    name: r.item_name,
    creator: r.created_by,
    quantity: normalizeQuantity(r.quantity),
    purchased: r.purchased,
    sortOrder: r.sort_order ?? 0,
    createdAt: r.created_at,
  }
}

async function fetchCalendarRowsForRange(
  client: SupabaseClient,
  pStart: string,
  pEnd: string,
): Promise<CalendarEvent[]> {
  const rpc = await client.rpc('calendar_events_for_month', {
    p_start: pStart,
    p_end: pEnd,
  })

  if (!rpc.error && rpc.data) {
    return (rpc.data as CalendarRow[]).map(rowToEvent)
  }

  const [noneSeries, recurring] = await Promise.all([
    client
      .from('calendar_events')
      .select(CAL_SELECT)
      .eq('recurrence', 'none')
      .gte('event_date', pStart)
      .lte('event_date', pEnd),
    client
      .from('calendar_events')
      .select(CAL_SELECT)
      .neq('recurrence', 'none')
      .lte('event_date', pEnd)
      .or(`recurrence_end_date.is.null,recurrence_end_date.gte.${pStart}`),
  ])

  if (noneSeries.error) throw noneSeries.error
  if (recurring.error) throw recurring.error
  const merged = new Map<string, CalendarRow>()
  for (const row of noneSeries.data ?? [])
    merged.set(row.id, row as CalendarRow)
  for (const row of recurring.data ?? []) merged.set(row.id, row as CalendarRow)

  return [...merged.values()].map(rowToEvent)
}

export async function fetchCalendarEventsForMonth(
  client: SupabaseClient,
  year: number,
  monthIndex: number,
): Promise<CalendarEvent[]> {
  const { start, end } = calendarGrid(year, monthIndex)
  return fetchCalendarRowsForRange(client, toYmd(start), toYmd(end))
}

/** From this Monday, for the Home week strip, to six months ahead. */
export function dashboardRange() {
  const start = new Date()
  const end = new Date(start)
  end.setMonth(end.getMonth() + 6)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return { start: toYmd(start), end: toYmd(end) }
}

export async function fetchCalendarEventsForDashboard(
  client: SupabaseClient,
): Promise<CalendarEvent[]> {
  const { start, end } = dashboardRange()
  return fetchCalendarRowsForRange(client, start, end)
}

export async function fetchShoppingItems(
  client: SupabaseClient,
): Promise<ShoppingItem[]> {
  // Try the new ordering first. If the column isn’t deployed yet we’ll get a
  // PostgREST/Postgres “column does not exist” error and silently fall back.
  if (sortOrderSupported !== false) {
    const { data, error } = await client
      .from('shopping_items')
      .select(SHOP_SELECT)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (!error) {
      if (sortOrderSupported === null) sortOrderSupported = true
      return (data as ShoppingRow[] | null)?.map(rowToShoppingItem) ?? []
    }
    if (!isMissingSortOrderError(error)) throw error
    sortOrderSupported = false
  }

  const { data, error } = await client
    .from('shopping_items')
    .select(SHOP_SELECT)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data as ShoppingRow[] | null)?.map(rowToShoppingItem) ?? []
}

function eventPayload(e: CalendarEvent, userId: string) {
  const base = {
    id: e.id,
    created_by: userId,
    title: e.title,
    notes: e.notes,
    event_date: e.eventDate,
    event_time: e.eventTime,
    ...(e.assignedTo ? { assigned_to: e.assignedTo } : {}),
    ...(e.endTime ? { end_time: e.endTime } : {}),
    recurrence: e.recurrence,
    recurrence_end_date: e.recurrenceEndDate,
  }
  // Only attach is_anniversary when the column is known to exist; otherwise
  // PostgREST rejects the whole row with a 400.
  return anniversarySupported === false
    ? base
    : { ...base, is_anniversary: e.isAnniversary }
}

function shoppingPayload(i: ShoppingItem, userId: string) {
  const base = {
    id: i.id,
    created_by: userId,
    item_name: i.name,
    quantity: normalizeQuantity(i.quantity),
    purchased: i.purchased,
  }
  // Only attach sort_order when the column is known to exist; otherwise
  // PostgREST rejects the whole row with a 400.
  return sortOrderSupported === false
    ? base
    : { ...base, sort_order: i.sortOrder }
}

function sameEvent(a: CalendarEvent, b: CalendarEvent) {
  return (
    a.title === b.title &&
    a.notes === b.notes &&
    a.eventDate === b.eventDate &&
    a.eventTime === b.eventTime &&
    a.endTime === b.endTime &&
    a.assignedTo === b.assignedTo &&
    a.recurrence === b.recurrence &&
    a.recurrenceEndDate === b.recurrenceEndDate &&
    a.isAnniversary === b.isAnniversary
  )
}

function sameItem(a: ShoppingItem, b: ShoppingItem) {
  return (
    a.name === b.name &&
    a.quantity === b.quantity &&
    a.purchased === b.purchased &&
    a.sortOrder === b.sortOrder
  )
}

export async function persistCalendarChange(
  client: SupabaseClient,
  userId: string,
  prev: CalendarEvent[],
  next: CalendarEvent[],
) {
  const prevMap = new Map(prev.map((e) => [e.id, e]))
  const nextMap = new Map(next.map((e) => [e.id, e]))

  const removed = [...prevMap.keys()].filter((id) => !nextMap.has(id))
  for (const id of removed) {
    const { error } = await client.from('calendar_events').delete().eq('id', id)
    if (error) throw error
  }

  for (const e of next) {
    if (!prevMap.has(e.id)) {
      const { error } = await client
        .from('calendar_events')
        .insert(eventPayload(e, userId))
      if (error && isMissingAnniversaryError(error)) {
        // Mirror the sort_order fallback: strip the new column and retry once,
        // then remember the column is missing so we stop sending it.
        anniversarySupported = false
        const retry = await client
          .from('calendar_events')
          .insert(eventPayload(e, userId))
        if (retry.error && !isAlreadySaved(retry.error)) throw retry.error
      } else if (error && !isAlreadySaved(error)) {
        throw error
      }
      continue
    }
    const p = prevMap.get(e.id)!
    if (!sameEvent(p, e)) {
      const updatePayload: Record<string, unknown> = {
        title: e.title,
        notes: e.notes,
        event_date: e.eventDate,
        event_time: e.eventTime,
        recurrence: e.recurrence,
        recurrence_end_date: e.recurrenceEndDate,
      }
      if (e.assignedTo !== p.assignedTo)
        updatePayload.assigned_to = e.assignedTo ?? null
      if (e.endTime !== p.endTime) updatePayload.end_time = e.endTime ?? null
      if (anniversarySupported !== false) {
        updatePayload.is_anniversary = e.isAnniversary
      }
      const { error } = await client
        .from('calendar_events')
        .update(updatePayload)
        .eq('id', e.id)
      if (error && isMissingAnniversaryError(error)) {
        anniversarySupported = false
        delete updatePayload.is_anniversary
        const retry = await client
          .from('calendar_events')
          .update(updatePayload)
          .eq('id', e.id)
        if (retry.error) throw retry.error
      } else if (error) {
        throw error
      }
    }
  }
}

export async function persistShoppingChange(
  client: SupabaseClient,
  userId: string,
  prev: ShoppingItem[],
  next: ShoppingItem[],
) {
  const prevMap = new Map(prev.map((i) => [i.id, i]))
  const nextMap = new Map(next.map((i) => [i.id, i]))

  const removed = [...prevMap.keys()].filter((id) => !nextMap.has(id))
  for (const id of removed) {
    const { error } = await client.from('shopping_items').delete().eq('id', id)
    if (error) throw error
  }

  // A pasted list should succeed or fail together in one request.
  const additions = next.filter((item) => !prevMap.has(item.id))
  if (additions.length) {
    const insert = () =>
      client
        .from('shopping_items')
        .insert(additions.map((item) => shoppingPayload(item, userId)))
    const { error } = await insert()
    if (error && isMissingSortOrderError(error)) {
      sortOrderSupported = false
      const retry = await insert()
      if (retry.error && !isAlreadySaved(retry.error)) throw retry.error
    } else if (error && !isAlreadySaved(error)) throw error
  }

  for (const item of next) {
    const p = prevMap.get(item.id)
    if (!p) continue
    if (!sameItem(p, item)) {
      const updatePayload: Record<string, unknown> = {
        item_name: item.name,
        quantity: item.quantity,
        purchased: item.purchased,
      }
      if (sortOrderSupported !== false) {
        updatePayload.sort_order = item.sortOrder
      }
      const { error } = await client
        .from('shopping_items')
        .update(updatePayload)
        .eq('id', item.id)
      // If the column truly isn’t there, flip the flag and retry without it
      // so a subsequent partner edit doesn’t spam errors forever.
      if (error && isMissingSortOrderError(error)) {
        sortOrderSupported = false
        delete updatePayload.sort_order
        const retry = await client
          .from('shopping_items')
          .update(updatePayload)
          .eq('id', item.id)
        if (retry.error) throw retry.error
      } else if (error) {
        throw error
      }
    }
  }
}
