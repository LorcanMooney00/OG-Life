import { addressOf } from './addresses'
import { dateFormat, formatLongDate, parseYmd, toYmd } from './date'
import { aimsOn, comingUp, isOn, type Goal } from './goals'
import { weekLabel, whichWeek } from './weekPlans'

const dayAndMonth = dateFormat({ day: 'numeric', month: 'long' })

/** When an aim is to be reached: "by 1 March". */
export const aimedAt = ({ until }: Goal) =>
  until ? 'by ' + dayAndMonth(parseYmd(until)) : 'to aim for'

function whenNext(goal: Goal, date: Date, today: Date) {
  if (goal.kind === 'aim') return aimedAt(goal)
  if (goal.kind === 'day') return formatLongDate(date)
  const week = whichWeek(date, today)
  return week === 'that week' ? 'in ' + weekLabel(date) : 'any day ' + week
}

/** Every goal that is not over, once, with the page it is on next. */
export function goalIndex(goals: Goal[], today: Date) {
  const now = [
    ...goals.filter((goal) => isOn(goal, today)),
    ...aimsOn(goals, today).open,
  ]
  return [
    ...now.map((goal) => ({ goal, date: today })),
    ...comingUp(goals, today),
  ].map(({ goal, date }) => ({
    heading: 'Goal · ' + whenNext(goal, date, today),
    title: goal.title,
    url: addressOf('goals', { date: toYmd(date) }),
  }))
}
