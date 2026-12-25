import { addressOf } from './addresses'
import { farDateFormat, parseYmd, toYmd } from './date'
import { aimsOn, comingUp, isOn, type Goal } from './goals'
import { monthName } from './months'
import { whichWeek } from './weekPlans'

const dayAndMonth = farDateFormat({ day: 'numeric', month: 'long' })
const longDay = farDateFormat({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** When an aim is to be reached: "by 1 March". */
export const aimedAt = ({ until }: Goal, today: Date) =>
  until ? 'by ' + dayAndMonth(parseYmd(until), today) : 'to aim for'

function whenNext(goal: Goal, date: Date, today: Date) {
  if (goal.kind === 'aim') return aimedAt(goal, today)
  if (goal.kind === 'day') return longDay(date, today)
  if (goal.kind === 'month') {
    const month = monthName(date, today)
    return month === 'this month' ? 'any day this month' : 'in ' + month
  }
  const week = whichWeek(date, today)
  return week === 'that week'
    ? 'in the week of ' + dayAndMonth(date, today)
    : 'any day ' + week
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
    // Without a date it opens on today, whenever that is.
    url: addressOf('goals', date === today ? {} : { date: toYmd(date) }),
  }))
}
