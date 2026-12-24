import type { ReactNode } from 'react'
import { isDone, rhythms, type Goal } from '../../lib/goals'
import { Count, Tally } from '../Tally'
import { GoalLine } from './GoalLine'
import { JustMe } from './JustMe'

/** A heading, the goals under it, and room for more. */
export function GoalList({
  heading,
  page,
  goals,
  onChange,
  children,
}: {
  heading: string
  page: string
  goals: Goal[]
  onChange: (goal: Goal) => void
  children: ReactNode
}) {
  const done = goals.filter((goal) => isDone(goal, page)).length
  return (
    <section className="goal-list">
      <div className="chapter" key={page}>
        <h2>{heading}</h2>
        {goals.length > 0 && (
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
      {goals.map((goal) => (
        <GoalLine
          key={goal.id}
          goal={goal}
          page={page}
          note={
            <>
              {goal.repeat !== 'once' && rhythms[goal.repeat]}{' '}
              <JustMe goal={goal} />
            </>
          }
          onChange={onChange}
          open={() => {}}
        />
      ))}
      {children}
    </section>
  )
}
