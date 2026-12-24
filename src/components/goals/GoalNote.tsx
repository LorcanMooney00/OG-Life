import { farDateFormat, parseYmd } from '../../lib/date'
import { rhythms, type Goal } from '../../lib/goals'

const shortDate = farDateFormat({ day: 'numeric', month: 'short' })

/** How often it comes round, and until when. */
export function GoalNote({ goal, today }: { goal: Goal; today: Date }) {
  const { repeat, until } = goal
  return (
    <span>
      {rhythms[repeat]}
      {until && ' until ' + shortDate(parseYmd(until), today)}
    </span>
  )
}
