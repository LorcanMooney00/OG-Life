import type { CalendarEvent } from '../types'
import { mondayOf, weekNumber } from './calendarGrid'
import { expandEventInRange, type EventOccurrence } from './calendarOccurrences'
import { addDays, parseYmd, toYmd } from './date'
import { tickId } from './eventChecks'

/** How many weeks back are loaded, so that what was in them can be found. */
export const WEEKS_KEPT = 4

/** What is to be done some time that week, in the order it was written. */
export function weekPlans(
  events: CalendarEvent[],
  date: Date,
): EventOccurrence[] {
  const monday = mondayOf(date)
  return events
    .filter((event) => event.forWeek)
    .flatMap((event) =>
      expandEventInRange(event, monday, addDays(monday, 6)).slice(0, 1),
    )
    .sort((a, b) => a.event.createdAt.localeCompare(b.event.createdAt))
}

export function countDone(
  plans: EventOccurrence[],
  ticks: ReadonlySet<string>,
) {
  return plans.filter(({ event, ymd }) => ticks.has(tickId(event, ymd))).length
}

/**
 * What last week ended without. It is offered for a week and then let go, and
 * repeats come round by themselves.
 */
export function leftOver(
  events: CalendarEvent[],
  today: Date,
  ticks: ReadonlySet<string>,
): CalendarEvent[] {
  const monday = mondayOf(today)
  const from = toYmd(addDays(monday, -7))
  return events.filter(
    ({ id, forWeek, recurrence, eventDate }) =>
      forWeek &&
      recurrence === 'none' &&
      eventDate >= from &&
      eventDate < toYmd(monday) &&
      !ticks.has(id),
  )
}

/** The same things, to be done in that week instead. */
export function moveToWeek(plans: CalendarEvent[], date: Date) {
  const eventDate = toYmd(mondayOf(date))
  return plans.map((plan) => ({ ...plan, eventDate }))
}

/** "this week", "next week", "last week", or "week 3" for any other. */
export function weekName(date: Date, today: Date) {
  const away = Math.round((+mondayOf(date) - +mondayOf(today)) / 604_800_000)
  if (!away) return 'this week'
  if (Math.abs(away) === 1) return away > 0 ? 'next week' : 'last week'
  return 'week ' + weekNumber(date)
}

/** "this week", "next week" or "last week", and "that week" for any other. */
export function whichWeek(date: Date, today: Date) {
  const name = weekName(date, today)
  return name.startsWith('week') ? 'that week' : name
}

/** "the week of 21 December" */
export function weekLabel(date: Date) {
  const day = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
  })
  return 'the week of ' + day.format(mondayOf(date))
}

/** "21 – 27 December" */
export function weekDates(date: Date, month: 'long' | 'short' = 'long') {
  const start = mondayOf(date)
  const end = addDays(start, 6)
  const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month })
  // Over New Year a range would spell out both years as well.
  return start.getFullYear() === end.getFullYear()
    ? day.formatRange(start, end)
    : day.format(start) + ' – ' + day.format(end)
}

/** Six Mondays, from last week on, or around `date` when it is further away. */
export function weeksAround(date: Date, today: Date) {
  const open = mondayOf(date)
  const last = addDays(mondayOf(today), -7)
  const away = Math.round((+open - +last) / 604_800_000)
  const first = away < 0 || away > 5 ? addDays(open, -7) : last
  return Array.from({ length: 6 }, (_, i) => addDays(first, 7 * i))
}

/** The Monday of the week a date is in. Half-typed dates are left alone. */
export function weekOf(ymd: string) {
  return ymd && toYmd(mondayOf(parseYmd(ymd)))
}

/** How a plan without a day can repeat. */
export const repeatsByWeek: string[] = [
  'none',
  'weekly',
  'biweekly',
  'every4weeks',
]

/** The same plan for any day of its week, without what needs a day. */
export function forAnyDay(event: CalendarEvent): CalendarEvent {
  const recurrence = repeatsByWeek.includes(event.recurrence)
    ? event.recurrence
    : 'none'
  return {
    ...event,
    forWeek: true,
    eventDate: weekOf(event.eventDate),
    eventTime: null,
    endTime: null,
    isAnniversary: false,
    recurrence,
    recurrenceEndDate: recurrence === 'none' ? null : event.recurrenceEndDate,
  }
}

/**
 * A series that has been told not to repeat stays on the pages it has been on,
 * and ends with the one that is open. Anything else is saved as it is planned.
 */
export function endSeries(
  series: CalendarEvent,
  plan: CalendarEvent,
  open: string,
): CalendarEvent {
  const { recurrence } = series
  if (recurrence === 'none' || plan.recurrence !== 'none') return plan
  const page = (ymd: string) => (plan.forWeek ? weekOf(ymd) : ymd)
  const start = page(series.eventDate)
  if (plan.eventDate !== start || page(open) <= start) return plan
  const last = addDays(parseYmd(page(open)), plan.forWeek ? 6 : 0)
  return { ...plan, recurrence, recurrenceEndDate: toYmd(last) }
}
