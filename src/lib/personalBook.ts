import { mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'

export const repeats = {
  once: 'Once',
  weekdays: 'Mon–Fri',
  weekends: 'Weekends',
  daily: 'Every day',
}
export const weekRepeats = {
  once: 'Once',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
}
export const rhythms = { ...repeats, ...weekRepeats }
export type Rhythm = keyof typeof rhythms
/** Its dates are days or, for something to do in a week, Mondays. */
export type Goal = {
  id: string
  text: string
  start: string
  repeat: Rhythm
  until?: string
  done: string[]
  skipped: string[]
}
export type Goals = {
  goals: Goal[]
  order: Record<string, string[]>
}
export type Unit = 'day' | 'week'
export type Book = Record<Unit, Goals>

const isList = (list: Goals | undefined) =>
  Array.isArray(list?.goals) && !!list.order

/** Null when there is a book but it can't be read. */
export function readBook(key: string): Book | null {
  const blank = { goals: [], order: {} }
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { day: blank, week: blank }
    // The days came first and had the book to themselves. They stay where they
    // were, so older copies of the app still find them and keep the week safe.
    const { week = blank, ...day } = JSON.parse(raw)
    return isList(day) && isList(week) ? { day, week } : null
  } catch {
    return null
  }
}

/** False when there is no room for it on this device. */
export function writeBook(key: string, { day, week }: Book) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...day, week }))
    return true
  } catch {
    return false
  }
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
export function goalsOn(list: Goals, date: Date) {
  const page = toYmd(date)
  const weekend = date.getDay() === 0 || date.getDay() === 6
  const order = list.order[page] ?? []
  const positions = new Map(order.map((id, i) => [id, i]))
  return list.goals
    .filter((goal) => {
      if (
        page < goal.start ||
        (goal.until && page > goal.until) ||
        goal.skipped.includes(page)
      )
        return false
      if (page === goal.start) return true
      switch (goal.repeat) {
        case 'once':
          return false
        case 'daily':
        case 'weekly':
          return true
        case 'weekdays':
          return !weekend
        case 'weekends':
          return weekend
        case 'biweekly': {
          const weeks = (+date - +parseYmd(goal.start)) / 604_800_000
          return Math.round(weeks) % 2 === 0
        }
      }
    })
    .sort(
      (a, b) =>
        (positions.get(a.id) ?? order.length) -
        (positions.get(b.id) ?? order.length),
    )
}

/** What last week ended without. Repeats come round by themselves. */
export function leftOver({ goals }: Goals, today: Date) {
  const monday = mondayOf(today)
  const from = toYmd(addDays(monday, -7))
  return goals.filter(
    ({ repeat, start, done }) =>
      repeat === 'once' &&
      start >= from &&
      start < toYmd(monday) &&
      !done.includes(start),
  )
}

/** The same list with those to be done on that page, under what it has now. */
export function moveTo(list: Goals, moved: Goal[], date: Date): Goals {
  const start = toYmd(date)
  return {
    ...list,
    goals: [
      ...list.goals.filter((goal) => !moved.includes(goal)),
      ...moved.map((goal) => ({ ...goal, start })),
    ],
  }
}
