import { addDays } from './date'
import { comingUp, isOn, type Goal } from './goals'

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

/** Whether the Overview shows it, for now or among what is coming. */
export const onOverview = (goal: Goal, today: Date) =>
  goal.kind === 'aim' ||
  isOn(goal, today) ||
  comingSoon([goal], today).length > 0
