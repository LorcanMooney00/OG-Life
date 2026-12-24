import type { CalendarEvent } from '../types'
import { byDay, type Dated } from './byDay'
import { addDays, parseYmd } from './date'
import type { DatedReminder } from './reminders'
import { dashboardRange, monthRange } from './supabaseData'

/**
 * The next three days with anything on them after a day, or from today on if that
 * day is over. It looks as far ahead as plans are loaded while that day is open.
 */
export function nextDays(
  events: CalendarEvent[],
  reminders: DatedReminder[],
  day: string,
  today: string,
): Dated[][] {
  const date = parseYmd(day)
  const from = day < today ? parseYmd(today) : addDays(date, 1)
  const month = monthRange(date.getFullYear(), date.getMonth())
  const agenda = dashboardRange()
  const near = agenda.start <= month.start && agenda.end >= month.end
  const to = parseYmd(near ? agenda.end : month.end)
  return [...byDay(events, reminders, from, to).values()].slice(0, 3)
}
