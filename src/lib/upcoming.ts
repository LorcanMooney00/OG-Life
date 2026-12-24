import type { CalendarEvent } from '../types'
import { byDay } from './byDay'
import { mondayOf } from './calendarGrid'
import type { EventOccurrence } from './calendarOccurrences'
import { addDays, parseYmd, toYmd } from './date'
import { everyDay } from './everyWeek'
import { dashboardRange } from './supabaseData'
import { weekPlans } from './weekPlans'

export type Day = { ymd: string; plans: EventOccurrence[] }
/** The first and last day of what is loaded. */
export type Loaded = { start: string; end: string }

export const monthOf = (ymd: string) => ymd.slice(0, 7)

/** Whether Upcoming has that day. Any other can be opened in the Calendar. */
export const isAhead = (ymd: string, today: string) =>
  ymd >= today && ymd <= dashboardRange().end

const filled = <T extends { plans: EventOccurrence[] }>(rows: T[]) =>
  rows.filter(({ plans }) => plans.length)

/**
 * Every day with something on it. What is there every day is written out today,
 * or on the day it starts, under the rest. There it says so, once for all.
 */
export function listDays(
  events: CalendarEvent[],
  { start, end }: Loaded,
  today: string,
): Day[] {
  const days = byDay(events, parseYmd(start), parseYmd(end))
  return filled(
    [...days].map(([ymd, plans]) => ({
      ymd,
      plans: plans
        .filter(
          (plan) =>
            !everyDay(plan) || ymd === today || ymd === plan.event.eventDate,
        )
        .sort((a, b) => +everyDay(a) - +everyDay(b)),
    })),
  )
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

/** Without accents, so that "oisin" finds Oisín, and with one kind of quote. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .toLocaleLowerCase()

/**
 * Plans with all of those words in their name or their note, each of them once:
 * the next time it comes, or else the last time it did. What is next is first.
 */
export function findPlans(
  events: CalendarEvent[],
  asked: string,
  { start, end }: Loaded,
  today: string,
) {
  const words = plain(asked).split(/\s+/)
  const matching = events.filter(({ title, notes }) => {
    const text = plain(title + ' ' + notes)
    return words.every((word) => text.includes(word))
  })
  const found = new Set<string>()
  const once = ({ event }: EventOccurrence) =>
    !found.has(event.id) && !!found.add(event.id)

  const all = [...byDay(matching, parseYmd(start), parseYmd(end))]
  const daysOf = (days: typeof all): Day[] =>
    filled(days.map(([ymd, plans]) => ({ ymd, plans: plans.filter(once) })))

  const thisWeek = mondayOf(parseYmd(today))
  const weeks: Date[] = []
  for (let week = thisWeek; toYmd(week) <= end; week = addDays(week, 7))
    weeks.push(week)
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
