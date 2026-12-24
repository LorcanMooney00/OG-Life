import { Fragment, type ReactNode } from 'react'
import { toYmd } from '../../lib/date'
import { isDone, pageOf, type Goal } from '../../lib/goals'
import { Count, Tally } from '../Tally'
import { GoalBell } from './GoalBell'
import { GoalLine } from './GoalLine'
import { GoalLock } from './GoalLock'
import { GoalOrder } from './GoalOrder'
import { MovableGoal } from './MovableGoal'

/** A heading, the goals under it, and room for more. */
export function GoalList({
  kind,
  heading,
  date,
  today,
  goals,
  fresh,
  note,
  onChange,
  onLock,
  onOpen,
  onBell,
  children,
}: {
  kind: Goal['kind']
  heading: string
  /** Any day of the page that is open or, for aims, today. */
  date: Date
  today: Date
  goals: Goal[]
  /** The ids of those that were only just written. */
  fresh: string[]
  /** What an aim has to say. How often a goal comes is on its slip only. */
  note?: (goal: Goal) => ReactNode
  onChange: (...goals: Goal[]) => void
  onLock: (goal: Goal, undo: string) => void
  onOpen: (goal: Goal) => void
  /** Opens the slip for its alert. */
  onBell: (goal: Goal) => void
  children: ReactNode
}) {
  const page = pageOf(kind, date)
  const early = page > toYmd(today)
  const done = goals.filter((goal) => isDone(goal, page)).length
  return (
    <section className="goal-list" data-kind={kind}>
      <div className="chapter">
        <h2>{heading}</h2>
        {kind !== 'aim' && !early && goals.length > 0 && (
          <Fragment key={page}>
            <Tally
              done={done}
              total={goals.length}
              label={heading + ', done'}
            />
            <Count done={done} total={goals.length} />
          </Fragment>
        )}
      </div>
      <GoalOrder goals={goals} onChange={onChange}>
        <div className="goal-rows">
          {goals.map((goal) => (
            <MovableGoal
              key={page + goal.id}
              goal={goal}
              alone={goals.length === 1}
            >
              <GoalLine
                goal={goal}
                page={page}
                note={note?.(goal)}
                fresh={fresh.includes(goal.id)}
                onChange={onChange}
                open={() => onOpen(goal)}
              >
                <GoalLock
                  goal={goal}
                  onLock={onLock}
                  open={() => onOpen(goal)}
                />
                <GoalBell goal={goal} now={today} open={() => onBell(goal)} />
              </GoalLine>
            </MovableGoal>
          ))}
        </div>
      </GoalOrder>
      {children}
    </section>
  )
}
