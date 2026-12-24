import type { ReactNode } from 'react'
import { isDone, type Goal } from '../../lib/goals'
import { Count, Tally } from '../Tally'
import { GoalLine } from './GoalLine'
import { GoalOrder } from './GoalOrder'
import { MovableGoal } from './MovableGoal'

/** A heading, the goals under it, and room for more. */
export function GoalList({
  heading,
  page,
  goals,
  counted,
  early,
  fresh,
  note,
  onChange,
  onOpen,
  children,
}: {
  heading: string
  page: string
  goals: Goal[]
  /** Keeps a tally of how many are done. */
  counted?: boolean
  /** The page is still to come, so nothing on it can be ticked yet. */
  early?: boolean
  /** The ids of those that were only just written. */
  fresh: string[]
  note: (goal: Goal) => ReactNode
  onChange: (goal: Goal) => void
  onOpen: (goal: Goal) => void
  children: ReactNode
}) {
  const done = goals.filter((goal) => isDone(goal, page)).length
  return (
    <section className="goal-list">
      <div className="chapter" key={page}>
        <h2>{heading}</h2>
        {counted && !early && goals.length > 0 && (
          <>
            <Tally
              done={done}
              total={goals.length}
              label={heading + ', done'}
            />
            <Count done={done} total={goals.length} />
          </>
        )}
      </div>
      <GoalOrder goals={goals} onChange={onChange}>
        {goals.map((goal) => (
          <MovableGoal
            key={page + goal.id}
            goal={goal}
            alone={goals.length === 1}
          >
            <GoalLine
              goal={goal}
              page={page}
              note={note(goal)}
              early={early}
              fresh={fresh.includes(goal.id)}
              onChange={onChange}
              open={() => onOpen(goal)}
            />
          </MovableGoal>
        ))}
      </GoalOrder>
      {children}
    </section>
  )
}
