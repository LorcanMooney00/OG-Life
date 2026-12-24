import type { CalendarEvent } from '../types'
import {
  collectOccurrencesInRange,
  type EventOccurrence,
} from './calendarOccurrences'
import { toYmd } from './date'
import type { DatedReminder } from './reminders'
import { asTitleAndNotes } from './reminderWords'

/** What there can be on a day. */
export type Dated = EventOccurrence | DatedReminder

/** The plan itself, or the reminder itself. */
export const thingOn = (on: Dated) => ('event' in on ? on.event : on.reminder)

/** What it is called. The notes of a reminder are under its first line. */
export const nameOn = (on: Dated) =>
  'event' in on ? on.event.title : asTitleAndNotes(on.reminder.title).title

/** Its day and time, for sorting. What has no time comes before what has. */
function place(on: Dated) {
  if ('event' in on)
    return on.ymd + ' ' + (on.event.eventTime?.slice(0, 5) ?? '')
  return on.first ? on.ymd : on.ymd + ' ' + on.time
}

/** All of these by their day, in order. */
export function intoDays(all: Dated[]) {
  const days = new Map<string, Dated[]>()
  const sorted = all
    .map((on) => ({ on, at: place(on) }))
    .sort((a, b) => +(a.at > b.at) - +(a.at < b.at))
  for (const { on } of sorted) {
    const day = days.get(on.ymd)
    if (day) day.push(on)
    else days.set(on.ymd, [on])
  }
  return days
}

/** What is on each day from one date to another. Empty days are left out. */
export const byDay = (
  events: CalendarEvent[],
  reminders: DatedReminder[],
  from: Date,
  to: Date,
) =>
  intoDays([
    ...collectOccurrencesInRange(events, from, to),
    ...reminders.filter(({ ymd }) => ymd >= toYmd(from) && ymd <= toYmd(to)),
  ])

/** Room on the Overview for what is overdue, and for the rest of today. */
const ROOM = [3, 4]

/**
 * What there is room for, and what was written just now. Of what is overdue it is
 * the newest: what is due right now matters more than what has waited for weeks.
 */
export function shortDay(things: Dated[], written: string[]) {
  const isWritten = (on: Dated) => written.includes(thingOn(on).id)
  const isOverdue = (on: Dated) => 'first' in on && on.first
  const overdue = things.filter(isOverdue)
  const rest = things.filter((on) => !isOverdue(on))
  return [
    ...overdue.filter(
      (on, i) => i >= overdue.length - ROOM[0] || isWritten(on),
    ),
    ...rest.filter((on, i) => i < ROOM[1] || isWritten(on)),
  ]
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
