import type { Goal } from '../../lib/goals'
import type { Kept } from '../WritingLine'

/** Today's goals, this week's, and what there is to aim for. */
export function HomeGoals(_props: {
  goals: Goal[]
  today: Date
  drafts: Kept
  onChange: (goals: Goal[]) => void
  /** Turns to a day in the Goals book. */
  open: (date: Date) => void
}) {
  return null
}
