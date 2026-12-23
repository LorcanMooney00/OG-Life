import { addDays } from './date'

export function mondayOf(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7))
}

/** Counted the way printed diaries do, where week 1 holds the first Thursday. */
export function weekNumber(date: Date) {
  const thursday = addDays(mondayOf(date), 3)
  thursday.setHours(12, 0, 0, 0)
  const first = new Date(thursday.getFullYear(), 0, 1, 12)
  return 1 + Math.floor(Math.round((+thursday - +first) / 86400000) / 7)
}

/** Include the entire first and last weeks, even across a year boundary. */
export function calendarGrid(year: number, month: number) {
  const start = mondayOf(new Date(year, month, 1))
  const end = addDays(mondayOf(new Date(year, month + 1, 0)), 6)
  const days: Date[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day)
  return { start, end, days }
}

export function inMonth(date: Date, year: number, month: number) {
  const last = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(date.getDate(), last))
}
