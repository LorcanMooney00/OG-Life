import type { CalendarEvent } from '../types'

type Row = { id: string }
type RowChange<T extends Row> = { prev: T[]; next: T[] }

/** Apply a change to any list that may contain the same rows. */
export function applyChange<T extends Row>(
  rows: T[],
  { prev, next }: RowChange<T>,
): T[] {
  const incoming = new Map(next.map((row) => [row.id, row]))
  const removed = new Set(
    prev.filter((row) => !incoming.has(row.id)).map((row) => row.id),
  )
  const kept = rows
    .filter((row) => !removed.has(row.id))
    .map((row) => {
      const edited = incoming.get(row.id)
      incoming.delete(row.id)
      return edited ?? row
    })
  return [...kept, ...incoming.values()]
}

export function invertChange<C extends { prev: unknown[]; next: unknown[] }>(
  change: C,
): C {
  return { ...change, prev: change.next, next: change.prev }
}

/**
 * When something happens is one decision. Half of one and half of another could
 * end before it starts.
 */
const when: (keyof CalendarEvent)[] = [
  'forWeek',
  'eventDate',
  'eventTime',
  'endTime',
  'recurrence',
  'recurrenceEndDate',
]

/**
 * A plan as it is `now`, with only what was changed in a form that has been open
 * for a while. Someone else may have changed the rest of it in the meantime.
 */
export function mergePlan(
  now: CalendarEvent,
  opened: CalendarEvent,
  edited: CalendarEvent,
): CalendarEvent {
  const changed = (Object.keys(edited) as (keyof CalendarEvent)[]).filter(
    (key) => edited[key] !== opened[key],
  )
  const moved = changed.some((key) => when.includes(key))
  return {
    ...now,
    ...Object.fromEntries(
      [...changed, ...(moved ? when : [])].map((key) => [key, edited[key]]),
    ),
  }
}
