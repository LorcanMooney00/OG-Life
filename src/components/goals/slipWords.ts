import { mondayOf } from '../../lib/calendarGrid'
import { addDays, dateFormat, parseYmd, toYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { weekDates, whichWeek } from '../../lib/weekPlans'

const shortDay = dateFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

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
