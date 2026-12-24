import { useState, type ReactNode } from 'react'
import { farDateFormat, parseYmd, toYmd } from '../../lib/date'
import { aimedAt } from '../../lib/goalIndex'
import { aimsOn, type Goal } from '../../lib/goals'
import { Icon } from '../Design'
import { focusHeading } from './focusHeading'
import { GoalLine } from './GoalLine'
import { GoalList } from './GoalList'
import { GoalLock } from './GoalLock'

const dayAndMonth = farDateFormat({ day: 'numeric', month: 'long' })

/** What to reach some time, and what has been reached. */
export function Aims({
  goals,
  today,
  fresh,
  onChange,
  onLock,
  onOpen,
  onBell,
  children,
}: {
  goals: Goal[]
  today: Date
  fresh: string[]
  onChange: (goal: Goal) => void
  onLock: (goal: Goal, undo: string) => void
  onOpen: (goal: Goal) => void
  onBell: (goal: Goal) => void
  children: ReactNode
}) {
  const [shown, setShown] = useState(false)
  const day = toYmd(today)
  const { open, reached } = aimsOn(goals, today)
  return (
    <GoalList
      kind="aim"
      heading="To aim for"
      date={today}
      today={today}
      goals={open}
      fresh={fresh}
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
      onChange={onChange}
      onLock={onLock}
      onOpen={onOpen}
      onBell={onBell}
    >
      {children}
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
