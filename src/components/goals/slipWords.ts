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
import { pageOf, turn, type Goal } from '../../lib/goals'
import { monthName } from '../../lib/months'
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

/** Any date there can be in a month. The 31st is the last day of a shorter one. */
export const datesOfMonth = Array.from({ length: 31 }, (_, i) => {
  const date = i + 1
  const ending = { 1: 'st', 2: 'nd', 3: 'rd' }[date % 10]
  const isTeen = date > 10 && date < 14
  return [
    i,
    i === 30 ? 'Last day' : date + ((!isTeen && ending) || 'th'),
  ] as const
})

/** "this week", "next week" or, for any other, "4 – 10 Jan". */
function weekWords(date: Date, today: Date) {
  const name = whichWeek(date, today)
  return name === 'that week' ? weekDates(date) : name
}

/** The page a goal is on that day: "today", "Tue 29 Dec", "this week", "January". */
export function pageName(kind: Goal['kind'], date: Date, today: Date) {
  if (kind === 'week') return weekWords(date, today)
  if (kind === 'month') return monthName(date, today)
  return toYmd(date) === toYmd(today) ? 'today' : shortDay(date)
}

/** The next 13 weeks or months, and the one it starts in already. */
export function pageChoices(kind: Goal['kind'], start: string, today: Date) {
  const first = parseYmd(pageOf(kind, today))
  const pages = Array.from({ length: 13 }, (_, i) =>
    toYmd(turn(kind, first, i)),
  )
  return [...new Set([start, ...pages])].sort().map((page) => {
    const name = pageName(kind, parseYmd(page), today)
    return [page, name[0].toUpperCase() + name.slice(1)] as const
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
