import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarEvent, ShoppingItem } from '../types'
import { calendarGrid, mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'
import { normalizeQuantity } from './shoppingDisplay'
import { WEEKS_KEPT } from './weekPlans'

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
  /** Optional — present once supabase/week_plans.sql has been run. */
  for_week?: boolean | null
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
    // An older copy of the app can give one a time, or another day than the
    // Monday of its week. Either puts it on that day.
    forWeek:
      Boolean(r.for_week) &&
      !r.event_time &&
      parseYmd(r.event_date).getDay() === 1,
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
  // Only a missing function has another way in. Asking twice more while the
  // database is struggling would make things worse.
  if (rpc.error && !['PGRST202', '42883'].includes(rpc.error.code))
    throw rpc.error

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

/**
 * The days shown for a month, and the weeks around them that This week offers
 * when one of those days is open. See `weeksAround`.
 */
export function monthRange(year: number, month: number) {
  const { start, end } = calendarGrid(year, month)
  return { start: toYmd(addDays(start, -7)), end: toYmd(addDays(end, 35)) }
}

export async function fetchCalendarEventsForMonth(
  client: SupabaseClient,
  year: number,
  month: number,
): Promise<CalendarEvent[]> {
  const { start, end } = monthRange(year, month)
  return fetchCalendarRowsForRange(client, start, end)
}

/**
 * From the weeks around this month to seven months ahead, so the next few
 * months open at once. Always at least the four weeks before this one, so that
 * what was in them can be found.
 */
export function dashboardRange() {
  const today = new Date()
  const { start } = monthRange(today.getFullYear(), today.getMonth())
  const earlier = toYmd(addDays(mondayOf(today), -7 * WEEKS_KEPT))
  const end = new Date(today)
  end.setMonth(end.getMonth() + 7)
  return { start: earlier < start ? earlier : start, end: toYmd(end) }
}

/** The most rows Supabase puts in one reply. It drops the rest silently. */
const PAGE = 1000

/** Every row, however many there are. The order must never leave a tie. */
export async function everyRow<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { code: string } | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE) return rows
  }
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
  const load = (byPosition: boolean) =>
    everyRow<ShoppingRow>((from, to) => {
      const rows = client.from('shopping_items').select(SHOP_SELECT)
      return (byPosition ? rows.order('sort_order') : rows)
        .order('created_at')
        .order('id')
        .range(from, to)
    })
  if (sortOrderSupported !== false) {
    try {
      const rows = await load(true)
      sortOrderSupported = true
      return rows.map(rowToShoppingItem)
    } catch (error) {
      if (!isMissingSortOrderError(error as { code?: string })) throw error
      sortOrderSupported = false
    }
  }
  return (await load(false)).map(rowToShoppingItem)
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
    // A week lists them in the order they were written, also after an Undo.
    ...(e.forWeek ? { for_week: true, created_at: e.createdAt } : {}),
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

type Fields = Record<string, unknown>

/** Only what this person changed, so a partner's edit to the rest is kept. */
export function changedFields(before: Fields, after: Fields): Fields {
  return Object.fromEntries(
    Object.entries(after).filter(([name, value]) => value !== before[name]),
  )
}

function changedEvent(p: CalendarEvent, e: CalendarEvent): Fields {
  const details = (row: CalendarEvent) => ({
    title: row.title,
    notes: row.notes,
    assigned_to: row.assignedTo ?? null,
    is_anniversary: row.isAnniversary,
  })
  // When it happens is one decision. Half of one and half of another could end
  // before it starts, or turn an event back into the to-do that an older copy of
  // the app made it from.
  const when = (row: CalendarEvent) => ({
    event_date: row.eventDate,
    event_time: row.eventTime,
    end_time: row.endTime ?? null,
    recurrence: row.recurrence,
    recurrence_end_date: row.recurrenceEndDate,
    for_week: !!row.forWeek,
  })
  const fields = changedFields(details(p), details(e))
  if (anniversarySupported === false) delete fields.is_anniversary
  return Object.keys(changedFields(when(p), when(e))).length
    ? { ...fields, ...when(e) }
    : fields
}

function changedItem(p: ShoppingItem, i: ShoppingItem): Fields {
  const row = (item: ShoppingItem) => ({
    item_name: item.name,
    quantity: item.quantity,
    purchased: item.purchased,
    sort_order: item.sortOrder,
  })
  const fields = changedFields(row(p), row(i))
  if (sortOrderSupported === false) delete fields.sort_order
  return fields
}

/** Matches og_cap_rows in supabase/usage_limits.sql. */
export const MAX_INSERT = 500

/** One request for up to a hundred rows, rather than one for each. */
export async function removeRows(
  client: SupabaseClient,
  table: 'calendar_events' | 'shopping_items' | 'goals',
  ids: string[],
) {
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await client
      .from(table)
      .delete()
      .in('id', ids.slice(i, i + 100))
    if (error) throw error
  }
}

export async function persistCalendarChange(
  client: SupabaseClient,
  userId: string,
  prev: CalendarEvent[],
  next: CalendarEvent[],
) {
  const prevMap = new Map(prev.map((e) => [e.id, e]))
  const nextMap = new Map(next.map((e) => [e.id, e]))

  await removeRows(
    client,
    'calendar_events',
    [...prevMap.keys()].filter((id) => !nextMap.has(id)),
  )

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
    const fields = changedEvent(prevMap.get(e.id)!, e)
    if (!Object.keys(fields).length) continue
    const update = () =>
      client.from('calendar_events').update(fields).eq('id', e.id)
    const { error } = await update()
    if (error && isMissingAnniversaryError(error)) {
      anniversarySupported = false
      delete fields.is_anniversary
      if (!Object.keys(fields).length) continue
      const retry = await update()
      if (retry.error) throw retry.error
    } else if (error) throw error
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

  await removeRows(
    client,
    'shopping_items',
    [...prevMap.keys()].filter((id) => !nextMap.has(id)),
  )

  // A pasted list goes in one request, up to the most the database accepts.
  const additions = next.filter((item) => !prevMap.has(item.id))
  for (let i = 0; i < additions.length; i += MAX_INSERT) {
    const batch = additions.slice(i, i + MAX_INSERT)
    const insert = () =>
      client
        .from('shopping_items')
        .insert(batch.map((item) => shoppingPayload(item, userId)))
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
    const fields = changedItem(p, item)
    if (!Object.keys(fields).length) continue
    const update = () =>
      client.from('shopping_items').update(fields).eq('id', item.id)
    const { error } = await update()
    // If the column truly isn’t there, flip the flag and retry without it
    // so a subsequent partner edit doesn’t spam errors forever.
    if (error && isMissingSortOrderError(error)) {
      sortOrderSupported = false
      delete fields.sort_order
      if (!Object.keys(fields).length) continue
      const retry = await update()
      if (retry.error) throw retry.error
    } else if (error) throw error
  }
}
