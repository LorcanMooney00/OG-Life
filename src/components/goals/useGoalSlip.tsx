import { useEffect, useRef, useState } from 'react'
import type { Goal } from '../../lib/goals'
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
  /** It starts on another day than it did. */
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
      const heading = document.querySelector<HTMLElement>(
        `.goal-list[data-kind='${last.current.kind}'] h2`,
      )!
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      last.current = undefined
    }
  }, [id, opened])

  function save(changed: Goal | null, undo?: string) {
    onChange(
      goals.flatMap((goal) => (goal.id === id ? (changed ?? []) : goal)),
      undo,
    )
    if (changed && changed.start !== opened?.start) onMoved(changed)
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
