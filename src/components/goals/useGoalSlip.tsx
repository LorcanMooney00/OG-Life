import { useEffect, useRef, useState } from 'react'
import type { Goal } from '../../lib/goals'
import { focusHeading } from './focusHeading'
import { GoalSheet } from './GoalSheet'

/** The slip that a goal is changed on, once its words have been pressed. */
export function useGoalSlip({
  goals,
  date,
  onChange,
  onMoved,
}: {
  goals: Goal[]
  /** The day the book is open on. */
  date: Date
  onChange: (goals: Goal[], undo?: string) => void
  /** It is to be found in another place than it was. */
  onMoved: (goal: Goal) => void
}) {
  const [id, setId] = useState<string>()
  // As it is now, as a partner may change or tick it while the slip is open.
  const opened = goals.find((goal) => goal.id === id)
  const last = useRef<Goal>(undefined)
  useEffect(() => {
    if (opened) last.current = opened
    // Its words have gone from the page, so carry on from the heading.
    else if (!id && last.current && document.activeElement === document.body) {
      focusHeading(last.current.kind)
      last.current = undefined
    }
  }, [id, opened])

  function save(changed: Goal | null, undo?: string) {
    onChange(
      goals.flatMap((goal) => (goal.id === id ? (changed ?? []) : goal)),
      undo,
    )
    if (!changed) return
    last.current = changed
    const when = ({ kind, start, repeat }: Goal) => kind + start + repeat
    if (when(changed) !== when(opened!)) onMoved(changed)
  }

  return {
    open: (goal: Goal) => setId(goal.id),
    slip: id && (
      <GoalSheet
        goal={opened}
        date={date}
        onChange={save}
        onClose={() => setId(undefined)}
      />
    ),
  }
}
