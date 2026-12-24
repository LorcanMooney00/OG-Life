import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { Lock } from './Lock'
import { LockSwitch } from './LockSwitch'

/** The lock at the end of a goal's line. Without a partner there is no need. */
export function GoalLock({
  goal,
  onLock,
  open,
}: {
  goal: Goal
  /** `undo` says who can see it now, with a way to take that back. */
  onLock: (goal: Goal, undo: string) => void
  /** Opens its slip. */
  open: () => void
}) {
  const { me, partners } = useSpace()
  if (!partners.length) return null
  // Only its writer can lock it. The slip says so, and who that is.
  if (goal.creator !== me.id)
    return (
      <button className="goal-lock" onClick={open}>
        <Lock open />
        <span className="sr-only">Who shares {goal.title}</span>
      </button>
    )
  const names = partners.map(({ name }) => name).join(' and ')
  return (
    <LockSwitch
      shared={goal.shared}
      onChange={(shared) =>
        onLock(
          { ...goal, shared },
          (shared ? names : 'Only you') + ' can see this now',
        )
      }
    >
      <span className="sr-only">
        Share {goal.title} with {names}
      </span>
    </LockSwitch>
  )
}
