import { flushSync } from 'react-dom'
import { ignoreSecondTap } from '../../lib/onePress'
import { Icon } from '../Design'
import type { GoalLineState } from './useGoalLine'

/** The "+" at the end of a heading. It opens a line there, or puts it away. */
export function AddHere({
  label,
  at: { id, begun, shown, turn },
  ...button
}: {
  label: string
  at: GoalLineState
  'data-add-here'?: ''
}) {
  return (
    <button
      {...button}
      type="button"
      className="goal-add"
      aria-label={label}
      aria-expanded={shown}
      // Words that were begun are never put away.
      disabled={begun}
      onClick={(e) => {
        ignoreSecondTap(e)
        // Phones only open the keyboard during the tap itself.
        flushSync(turn)
        document.getElementById(id)?.focus()
      }}
    >
      <Icon name="plus" size={20} />
    </button>
  )
}
