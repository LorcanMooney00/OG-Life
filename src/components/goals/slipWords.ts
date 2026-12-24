import { mondayOf } from '../../lib/calendarGrid'
import { addDays, dateFormat, parseYmd, toYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { weekDates, whichWeek } from '../../lib/weekPlans'

const shortDay = dateFormat({ weekday: 'short', day: 'numeric', month: 'short' })

/** "this week", "next week", or "4 – 10 Jan" for any other. */
function weekWords(date: Date, today: Date) {
  const name = whichWeek(date, today)
  return name === 'that week' ? weekDates(date) : name
}

/** "today", "this week" or "Tue 29 Dec". */
export function skipName(kind: Goal['kind'], date: Date, today: Date) {
  if (kind === 'week') return weekWords(date, today)
  return toYmd(date) === toYmd(today) ? 'today' : shortDay(date)
}

/** Three months of weeks to start in, by their Mondays, with the one it has. */
export function weekChoices(start: string, today: Date) {
  const weeks = Array.from({ length: 13 }, (_, i) =>
    toYmd(addDays(mondayOf(today), 7 * i)),
  )
  if (!weeks.includes(start)) weeks.push(start)
  return weeks.sort().map((monday) => {
    const name = weekWords(parseYmd(monday), today)
    return [monday, name[0].toUpperCase() + name.slice(1)] as const
  })
}
