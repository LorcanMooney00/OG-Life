import { dateFormat, parseYmd } from '../../lib/date'
import { rhythms, type Goal } from '../../lib/goals'
import { JustMe } from './JustMe'

const shortDate = dateFormat({ day: 'numeric', month: 'short' })

/** How often it comes and until when, and whether only its writer sees it. */
export function GoalNote({ goal }: { goal: Goal }) {
  const { repeat, until } = goal
  return (
    <>
      {repeat !== 'once' && (
        <span>
          {rhythms[repeat]}
          {until && ' until ' + shortDate(parseYmd(until))}
        </span>
      )}{' '}
      <JustMe goal={goal} />
    </>
  )
}
