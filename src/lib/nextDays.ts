import type { CalendarEvent } from '../types'
import { byDay } from './byDay'
import type { EventOccurrence } from './calendarOccurrences'
import { addDays, parseYmd } from './date'
import { dashboardRange, monthRange } from './supabaseData'

/**
 * The next three days with plans after a day, or from today on if that day is
 * over. It looks as far ahead as plans are loaded while that day is open.
 */
export function nextDays(
  events: CalendarEvent[],
  day: string,
  today: string,
): EventOccurrence[][] {
  const date = parseYmd(day)
  const from = day < today ? parseYmd(today) : addDays(date, 1)
  const month = monthRange(date.getFullYear(), date.getMonth())
  const agenda = dashboardRange()
  const near = agenda.start <= month.start && agenda.end >= month.end
  const to = parseYmd(near ? agenda.end : month.end)
  return [...byDay(events, from, to).values()].slice(0, 3)
}
