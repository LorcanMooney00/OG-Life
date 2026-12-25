import { useState, type ComponentProps } from 'react'
import { farDateFormat, parseYmd, toYmd } from '../../lib/date'
import { aimedAt } from '../../lib/goalIndex'
import { aimsOn } from '../../lib/goals'
import { Icon } from '../Design'
import { focusHeading } from './focusHeading'
import { GoalLine } from './GoalLine'
import { GoalList } from './GoalList'
import { GoalLock } from './GoalLock'

const dayAndMonth = farDateFormat({ day: 'numeric', month: 'long' })

/** What to reach some time, and what has been reached. */
export function Aims({
  goals,
  ...list
}: Omit<
  ComponentProps<typeof GoalList>,
  'kind' | 'heading' | 'date' | 'note' | 'placeholder' | 'children'
>) {
  const { today, onChange, onLock, onOpen } = list
  const [shown, setShown] = useState(false)
  const day = toYmd(today)
  const { open, reached } = aimsOn(goals, today)
  return (
    <GoalList
      {...list}
      kind="aim"
      heading="To aim for"
      placeholder="Add something to aim for"
      date={today}
      goals={open}
      note={(goal) =>
        goal.until && (
          <span data-late={goal.until < day || undefined}>
            {aimedAt(goal, today)}
            {goal.until < day && (
              <span className="sr-only">, which has passed</span>
            )}
          </span>
        )
      }
    >
      {reached.length > 0 && (
        <button
          className="goal-fold"
          aria-expanded={shown}
          onClick={() => setShown(!shown)}
        >
          {reached.length} reached <Icon name="down" size={15} />
        </button>
      )}
      {shown &&
        reached.map((goal) => (
          <GoalLine
            key={goal.id}
            goal={goal}
            page={day}
            note={<span>{dayAndMonth(parseYmd(goal.done[0]), today)}</span>}
            onChange={(goal) => {
              onChange(goal)
              focusHeading('aim')
            }}
            open={() => onOpen(goal)}
          >
            <GoalLock goal={goal} onLock={onLock} open={() => onOpen(goal)} />
          </GoalLine>
        ))}
    </GoalList>
  )
}
