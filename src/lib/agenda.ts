import type { CalendarEvent } from '../types'
import { byDay, intoDays, thingOn, type Dated } from './byDay'
import { mondayOf } from './calendarGrid'
import { collectOccurrencesInRange } from './calendarOccurrences'
import { addDays, parseYmd, toYmd } from './date'
import { everyDay, isStart } from './everyWeek'
import { plain } from './plain'
import type { DatedReminder } from './reminders'
import { dashboardRange } from './supabaseData'
import { weekPlans } from './weekPlans'

export type Day = {
  ymd: string
  plans: Dated[]
  /** For any day of the week that starts here. */
  anyDay?: boolean
}
/** The first and last day of what is loaded. */
type Loaded = { start: string; end: string }

export const monthOf = (ymd: string) => ymd.slice(0, 7)

/** Whether the agenda has that day. Any other can be opened in the month. */
export const isAhead = (ymd: string, today: string) =>
  ymd >= today && ymd <= dashboardRange().end

const filled = <T extends { plans: Dated[] }>(rows: T[]) =>
  rows.filter(({ plans }) => plans.length)

/** The Mondays from this one on, until that day. */
function weeksUntil(end: string, monday: Date) {
  const weeks: Date[] = []
  for (let week = monday; toYmd(week) <= end; week = addDays(week, 7))
    weeks.push(week)
  return weeks
}

/**
 * Every day from today on with something on it. What is there every day is written out
 * today, or on the day it starts, under the rest. There it says so, once for all. What
 * can be done on any day of a later week comes before its days, the first time only.
 */
export function listDays(
  events: CalendarEvent[],
  reminders: DatedReminder[],
  today: string,
  end: string,
): Day[] {
  const days = byDay(events, reminders, parseYmd(today), parseYmd(end))
  const thisWeek = mondayOf(parseYmd(today))
  const listed = new Set(weekPlans(events, thisWeek).map((o) => o.event.id))
  const weeks: Day[] = weeksUntil(end, addDays(thisWeek, 7)).map((monday) => ({
    ymd: toYmd(monday),
    anyDay: true,
    plans: weekPlans(events, monday).filter(
      ({ event: { id } }) => !listed.has(id) && !!listed.add(id),
    ),
  }))
  return filled([
    ...weeks,
    ...[...days].map(([ymd, plans]) => ({
      ymd,
      plans: plans
        .filter((plan) => !everyDay(plan) || ymd === today || isStart(plan))
        .sort((a, b) => +everyDay(a) - +everyDay(b)),
    })),
  ]).sort((a, b) => a.ymd.localeCompare(b.ymd))
}

export function byMonth(days: Day[]) {
  const months: { month: string; days: Day[] }[] = []
  for (const day of days) {
    const month = monthOf(day.ymd)
    if (months.at(-1)?.month !== month) months.push({ month, days: [] })
    months.at(-1)!.days.push(day)
  }
  return months
}

/**
 * Plans and reminders with all of those words in their name or their note, each
 * of them once: the next time it comes, or else the last time it did. What is
 * next is first.
 */
export function findPlans(
  events: CalendarEvent[],
  reminders: DatedReminder[],
  asked: string,
  { start, end }: Loaded,
  today: string,
) {
  const words = plain(asked).split(/\s+/).filter(Boolean)
  const matches = (text: string) => {
    const said = plain(text)
    return words.length > 0 && words.every((word) => said.includes(word))
  }
  const matching = events.filter(({ title, notes }) =>
    matches(title + ' ' + notes),
  )
  const found = new Set<string>()
  const once = (on: Dated) => {
    const { id } = thingOn(on)
    return !found.has(id) && !!found.add(id)
  }

  const all = [
    ...intoDays([
      ...collectOccurrencesInRange(matching, parseYmd(start), parseYmd(end)),
      // Every reminder is loaded, however far away it is.
      ...reminders.filter(({ reminder }) => matches(reminder.title)),
    ]),
  ]
  const daysOf = (days: typeof all): Day[] =>
    filled(days.map(([ymd, plans]) => ({ ymd, plans: plans.filter(once) })))

  const thisWeek = mondayOf(parseYmd(today))
  const weeks = weeksUntil(end, thisWeek)
  for (
    let week = addDays(thisWeek, -7);
    toYmd(week) >= start;
    week = addDays(week, -7)
  )
    weeks.push(week)

  return {
    coming: daysOf(all.filter(([ymd]) => ymd >= today)),
    gone: daysOf(all.filter(([ymd]) => ymd < today).reverse()),
    /** To-dos, by the Monday of their week. */
    anyDay: filled(
      weeks.map((monday) => ({
        monday,
        plans: weekPlans(matching, monday).filter(once),
      })),
    ),
  }
}
