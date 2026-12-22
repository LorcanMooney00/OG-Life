import { addDays, toYmd } from './date'

export const repeats = {
  once: 'Once',
  weekdays: 'Mon–Fri',
  weekends: 'Weekends',
  daily: 'Every day',
}
export type Rhythm = keyof typeof repeats
export type Goal = {
  id: string
  text: string
  start: string
  repeat: Rhythm
  until?: string
  done: string[]
  skipped: string[]
}
export type Book = {
  goals: Goal[]
  order: Record<string, string[]>
}

export function firstGoalDay(date: Date, repeat: Rhythm) {
  const weekday = date.getDay()
  if (repeat === 'weekends' && weekday > 0 && weekday < 6)
    return addDays(date, 6 - weekday)
  if (repeat === 'weekdays' && (weekday === 0 || weekday === 6))
    return addDays(date, weekday === 6 ? 2 : 1)
  return date
}

// A repeat is a rule, not a batch of copied goals. Ticks, skips and order
// belong to a single local date, including across daylight saving changes.
export function goalsOn(book: Book, date: Date) {
  const day = toYmd(date)
  const weekend = date.getDay() === 0 || date.getDay() === 6
  const order = book.order[day] ?? []
  const positions = new Map(order.map((id, i) => [id, i]))
  return book.goals
    .filter((goal) => {
      if (
        day < goal.start ||
        (goal.until && day > goal.until) ||
        goal.skipped.includes(day)
      )
        return false
      if (day === goal.start) return true
      switch (goal.repeat) {
        case 'once':
          return false
        case 'daily':
          return true
        case 'weekdays':
          return !weekend
        case 'weekends':
          return weekend
      }
    })
    .sort(
      (a, b) =>
        (positions.get(a.id) ?? order.length) -
        (positions.get(b.id) ?? order.length),
    )
}
