import type { CalendarEvent } from '../types'
import {
  collectOccurrencesInRange,
  type EventOccurrence,
} from './calendarOccurrences'

/** What is on each day from one date to another. Days without plans are left out. */
export function byDay(events: CalendarEvent[], from: Date, to: Date) {
  const days = new Map<string, EventOccurrence[]>()
  for (const plan of collectOccurrencesInRange(events, from, to)) {
    const day = days.get(plan.ymd)
    if (day) day.push(plan)
    else days.set(plan.ymd, [plan])
  }
  return days
}
