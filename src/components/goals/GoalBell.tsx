import { useId } from 'react'
import { canAlert, hasAlert } from '../../lib/goalAlert'
import type { Goal } from '../../lib/goals'
import { Bell } from './Bell'
import { alertWords } from './slipWords'

/** The bell at the end of a goal's line. It opens the slip for its alert. */
export function GoalBell({
  goal,
  now,
  open,
}: {
  goal: Goal
  now: Date
  open: () => void
}) {
  const id = useId()
  if (!canAlert(goal)) return null
  const set = hasAlert(goal)
  return (
    <button
      className="goal-bell"
      aria-label={'Alert for ' + goal.title}
      aria-describedby={id}
      aria-haspopup="dialog"
      onClick={open}
    >
      <Bell set={set} />
      <span id={id} hidden>
        {set ? alertWords(goal, now) : 'Not set'}
      </span>
    </button>
  )
}
