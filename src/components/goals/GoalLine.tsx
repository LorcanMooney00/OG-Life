import type { ReactNode } from 'react'
import { isDone, tick, type Goal } from '../../lib/goals'
import { haptic } from '../../lib/haptics'
import { TickMark } from '../EventCheck'
import { PlanText } from '../PlanLine'

/** A goal with its box to tick. Its words open it. */
export function GoalLine({
  goal,
  page,
  note,
  early,
  fresh,
  onChange,
  open,
}: {
  goal: Goal
  /** The day or the Monday it is ticked for. For an aim, today. */
  page: string
  note: ReactNode
  /** Its day is still to come, so it can't be ticked yet. */
  early?: boolean
  /** Only just written. */
  fresh?: boolean
  onChange: (goal: Goal) => void
  open: () => void
}) {
  const checked = isDone(goal, page)
  return (
    <div
      className="event-line"
      data-plan={goal.id}
      data-checked={checked || undefined}
    >
      <button
        type="button"
        className="event-check"
        role="checkbox"
        aria-checked={checked}
        aria-label={goal.title}
        disabled={early}
        onClick={() => {
          onChange(tick(goal, page))
          haptic(checked ? 'light' : 'success')
        }}
      >
        <TickMark />
      </button>
      <button
        className="writing-line plan-line"
        data-fresh={fresh || undefined}
        onClick={open}
      >
        <PlanText note={note}>{goal.title}</PlanText>
      </button>
    </div>
  )
}
