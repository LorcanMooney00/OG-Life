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

/** Old ones may have been written over several lines. */
export const onOneLine = (title: string) => title.replace(/\s*\n\s*/g, ' ')
