import type { CalendarEvent } from '../types'
import {
  addDays,
  dateFormat,
  farDateFormat,
  formatClockTime,
  parseYmd,
} from './date'
import { dayOf, type DatedReminder } from './reminders'

const weekday = dateFormat({ weekday: 'short' })
const longAgo = farDateFormat({ day: 'numeric', month: 'short' })

/** Its time, or its day if it is listed on another one because it is overdue. */
export function whenDue({ reminder, date, ymd, time }: DatedReminder) {
  if (dayOf(reminder) === ymd) return formatClockTime(time)
  const due = parseYmd(dayOf(reminder))
  return due > addDays(date, -7)
    ? weekday(due) + ' ' + due.getDate()
    : longAgo(due, date)
}

type Words = Pick<CalendarEvent, 'title' | 'notes'>

/** A reminder has no notes: what an event has there goes under its title. */
export const asOneText = ({ title, notes }: Words) =>
  [title.trim(), notes.trim()].filter(Boolean).join('\n')

/** The other way round: the first line is the title, which holds 500 letters. */
export function asTitleAndNotes(text: string): Words {
  const words = text.trim()
  const end = Math.min(words.search(/\n|$/), 500)
  return { title: words.slice(0, end), notes: words.slice(end).trim() }
}
