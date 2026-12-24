import type { CalendarEvent } from '../types'
import {
  collectOccurrencesInRange,
  type EventOccurrence,
} from './calendarOccurrences'
import { toYmd } from './date'
import type { DatedReminder } from './reminders'

/** What there can be on a day. */
export type Dated = EventOccurrence | DatedReminder

/** The plan itself, or the reminder itself. */
export const thingOn = (on: Dated) => ('event' in on ? on.event : on.reminder)

/** Its day and time, for sorting. What has no time comes before what has. */
function place(on: Dated) {
  if ('event' in on)
    return on.ymd + ' ' + (on.event.eventTime?.slice(0, 5) ?? '')
  return on.first ? on.ymd : on.ymd + ' ' + on.time
}

/** What is on each day from one date to another. Empty days are left out. */
export function byDay(
  events: CalendarEvent[],
  reminders: DatedReminder[],
  from: Date,
  to: Date,
) {
  const all = [
    ...collectOccurrencesInRange(events, from, to),
    ...reminders.filter(({ ymd }) => ymd >= toYmd(from) && ymd <= toYmd(to)),
  ]
    .map((on) => ({ on, at: place(on) }))
    .sort((a, b) => +(a.at > b.at) - +(a.at < b.at))
  const days = new Map<string, Dated[]>()
  for (const { on } of all) {
    const day = days.get(on.ymd)
    if (day) day.push(on)
    else days.set(on.ymd, [on])
  }
  return days
}

/** A number stays on the same line as its word. */
const many = (n: number, noun: string) =>
  n > 0 && n + '\u00a0' + noun + (n === 1 ? '' : 's')

/** "2 events, 1 reminder" */
export function countOf(things: Dated[]) {
  const events = things.filter((on) => 'event' in on).length
  const words = [
    many(events, 'event'),
    many(things.length - events, 'reminder'),
  ]
  return words.filter(Boolean).join(', ') || 'No events'
}
