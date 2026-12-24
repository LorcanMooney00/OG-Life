import {
  addDays,
  dateFormat,
  farDateFormat,
  formatClockTime,
  parseYmd,
  toYmd,
} from './date'
import { dayOf, type DatedReminder } from './reminders'

const thisWeek = dateFormat({ weekday: 'short', day: 'numeric' })
const longAgo = farDateFormat({ day: 'numeric', month: 'short' })

/** Its time, or its day if it is listed on another one because it is overdue. */
export function whenDue({ reminder, date, ymd, time }: DatedReminder) {
  const day = dayOf(reminder)
  if (day === ymd) return formatClockTime(time)
  const isRecent = day > toYmd(addDays(date, -7))
  return isRecent ? thisWeek(parseYmd(day)) : longAgo(parseYmd(day), date)
}

/** Old ones may have been written over several lines. */
export const onOneLine = (title: string) => title.replace(/\s*\n\s*/g, ' ')
