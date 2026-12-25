import type { ReactNode } from 'react'
import { isDone, tick, type Goal } from '../../lib/goals'
import { haptic } from '../../lib/haptics'
import { useSpace } from '../../lib/space'
import { TickMark } from '../EventCheck'
import { PlanText } from '../PlanLine'
import { TickBrick } from './TickBrick'

/** A goal with its box to tick. Its words open it. */
export function GoalLine({
  goal,
  page,
  when,
  note,
  fresh,
  onChange,
  open,
  children,
}: {
  goal: Goal
  /** The day or the Monday it is ticked for. For an aim, today. */
  page: string
  /** In a list of days, which one it is on. */
  when?: ReactNode
  note: ReactNode
  /** Only just written. */
  fresh?: boolean
  onChange: (goal: Goal) => void
  open: () => void
  /** At the end of the line. */
  children?: ReactNode
}) {
  const { me } = useSpace()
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
        onClick={() => {
          onChange(tick(goal, page, me.id))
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
        {when && <small>{when}</small>}
        <PlanText note={note}>{goal.title}</PlanText>
      </button>
      <TickBrick goal={goal} page={page} onChange={onChange} />
      {children}
    </div>
  )
}
