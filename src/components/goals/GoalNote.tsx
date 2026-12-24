import { farDateFormat, parseYmd } from '../../lib/date'
import { rhythms, type Goal } from '../../lib/goals'
import { JustMe } from './JustMe'

const shortDate = farDateFormat({ day: 'numeric', month: 'short' })

/** How often it comes and until when, and whether only its writer sees it. */
export function GoalNote({ goal, today }: { goal: Goal; today: Date }) {
  const { repeat, until } = goal
  return (
    <>
      {repeat !== 'once' && (
        <span>
          {rhythms[repeat]}
          {until && ' until ' + shortDate(parseYmd(until), today)}
        </span>
      )}{' '}
      <JustMe goal={goal} />
    </>
  )
}
