import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { Lock } from './Lock'

/** Marks what a partner can't see. Without one that goes without saying. */
export function JustMe({ goal }: { goal: Goal }) {
  const { partners } = useSpace()
  if (goal.shared || !partners.length) return null
  return (
    <span className="just-me">
      <Lock open={false} size={14} /> Just me
    </span>
  )
}
