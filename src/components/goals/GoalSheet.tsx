import type { Goal } from '../../lib/goals'

/** The slip of paper a goal is written or changed on. */
export function GoalSheet(_props: {
  /** Left out to write a new one. */
  goal?: Goal
  /** The page it was opened on. */
  date: Date
  /** The goal as it is now, or null once it is erased. The toast says `undo`. */
  onChange: (goal: Goal | null, undo?: string) => void
  onClose: () => void
}) {
  return null
}
