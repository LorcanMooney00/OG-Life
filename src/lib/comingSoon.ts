import { addDays } from './date'
import { comingUp, type Goal } from './goals'

/**
 * The goals that have a day in the next two weeks, each the next time it comes.
 * What is there every day would only fill the list.
 */
export function comingSoon(goals: Goal[], today: Date) {
  const last = addDays(today, 14)
  return comingUp(goals, today).filter(
    ({ goal: { kind, repeat }, date }) =>
      kind === 'day' &&
      repeat !== 'daily' &&
      repeat !== 'weekdays' &&
      date <= last,
  )
}
