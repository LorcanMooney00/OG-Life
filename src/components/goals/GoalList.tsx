import { Fragment, type ReactNode } from 'react'
import { toYmd } from '../../lib/date'
import { isDone, pageOf, type Goal } from '../../lib/goals'
import { Count, Tally } from '../Tally'
import type { Kept } from '../WritingLine'
import { AddHere } from './AddHere'
import { GoalBell } from './GoalBell'
import { GoalDraft } from './GoalDraft'
import { GoalLine } from './GoalLine'
import { GoalLock } from './GoalLock'
import { GoalOrder } from './GoalOrder'
import { MovableGoal } from './MovableGoal'
import { useGoalLine, type Asked } from './useGoalLine'

/** A heading, the goals under it, and a line for more once that is asked for. */
export function GoalList({
  kind,
  heading,
  date,
  today,
  goals,
  fresh,
  note,
  placeholder,
  kept,
  asked,
  onWrite,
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
  /** What can be added here: "Add something for today". */
  placeholder: string
  kept: Kept
  asked: Asked
  onWrite: (goals: Goal[]) => void
  onChange: (...goals: Goal[]) => void
  onLock: (goal: Goal, undo: string) => void
  onOpen: (goal: Goal) => void
  /** Opens the slip for its alert. */
  onBell: (goal: Goal) => void
  /** Anything else there is to say under them. */
  children?: ReactNode
}) {
  const page = pageOf(kind, date)
  const early = page > toYmd(today)
  const done = goals.filter((goal) => isDone(goal, page)).length
  const at = useGoalLine(kind, { date, today }, kept, asked)
  // The corner at the foot adds for the day. See addHere in AppHeader.
  const here = kind === 'day' ? '' : undefined
  return (
    <section className="goal-list" data-kind={kind}>
      <div className="chapter">
        <h2>{heading}</h2>
        {kind !== 'aim' && !early && goals.length > 0 && (
          <Fragment key={page}>
            <div className="tally-room">
              <Tally
                done={done}
                total={goals.length}
                label={heading + ', done'}
              />
            </div>
            <Count done={done} total={goals.length} />
          </Fragment>
        )}
        <AddHere
          label={placeholder}
          at={at}
          data-add-here={at.shown ? undefined : here}
        />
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
      <GoalDraft
        data-add-here={here}
        kind={kind}
        today={today}
        date={date}
        placeholder={placeholder}
        at={at}
        kept={kept}
        onWrite={onWrite}
      />
      {children}
    </section>
  )
}
