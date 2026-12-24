import { mondayOf } from '../../lib/calendarGrid'
import {
  addDays,
  dateFormat,
  farDateFormat,
  formatClockTime,
  parseYmd,
  toYmd,
} from '../../lib/date'
import { alertTime, nextAlert } from '../../lib/goalAlert'
import type { Goal } from '../../lib/goals'
import { weekDates, whichWeek } from '../../lib/weekPlans'

const weekdayAndDate = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
} as const
const shortDay = dateFormat(weekdayAndDate)
const farDay = farDateFormat(weekdayAndDate)
const weekday = dateFormat({ weekday: 'short' })

/** From Monday on, which is 0. */
export const weekdays = Array.from(
  { length: 7 },
  (_, i) => [i, weekday(addDays(mondayOf(new Date()), i))] as const,
)

/** "this week", "next week" or, for any other, "4 – 10 Jan". */
function weekWords(date: Date, today: Date) {
  const name = whichWeek(date, today)
  return name === 'that week' ? weekDates(date) : name
}

/** The page a goal is on that day: "today", "Tue 29 Dec" or "this week". */
export function pageName(kind: Goal['kind'], date: Date, today: Date) {
  if (kind === 'week') return weekWords(date, today)
  return toYmd(date) === toYmd(today) ? 'today' : shortDay(date)
}

/** The Mondays of the next three months, and the one it starts on already. */
export function weekChoices(start: string, today: Date) {
  const mondays = Array.from({ length: 13 }, (_, i) =>
    toYmd(addDays(mondayOf(today), 7 * i)),
  )
  return [...new Set([start, ...mondays])].sort().map((monday) => {
    const name = weekWords(parseYmd(monday), today)
    return [monday, name[0].toUpperCase() + name.slice(1)] as const
  })
}

/** What comes of a goal's alert: "Next alert: Mon 28 Dec at 19:00". */
export function alertWords(goal: Goal, now: Date) {
  const at = nextAlert(goal, now)
  if (at) {
    const day = toYmd(at) === toYmd(now) ? 'today' : farDay(at, now)
    const { time } = alertTime(goal.alert!)
    return `Next alert: ${day} at ${formatClockTime(time)}`
  }
  return goal.repeat === 'once' && goal.done.length
    ? 'It is ticked, so there is no alert to come.'
    : 'This time has already passed.'
}
