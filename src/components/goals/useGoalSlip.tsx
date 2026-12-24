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
  const [opened, setOpened] = useState<Goal>()
  const last = useRef<Goal>(undefined)
  useEffect(() => {
    if (opened) last.current = opened
    // Its words have gone from the page, so carry on from the heading.
    else if (last.current && document.activeElement === document.body) {
      const heading = document.querySelector<HTMLElement>(
        `.goal-list[data-kind='${last.current.kind}'] h2`,
      )!
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      last.current = undefined
    }
  }, [opened])

  function save(was: Goal, goal: Goal, undo?: string) {
    // The rest may have been changed by a partner while the slip was open.
    const changes = Object.entries(goal).filter(
      ([key, value]) => value !== was[key as keyof Goal],
    )
    onChange(
      goals.map((other) =>
        other.id === was.id
          ? { ...other, ...Object.fromEntries(changes) }
          : other,
      ),
      undo,
    )
    if (goal.start !== was.start) onMoved(goal)
  }

  return {
    open: setOpened,
    slip: opened && (
      <GoalSheet
        goal={opened}
        date={date}
        onChange={(goal, undo) =>
          goal
            ? save(opened, goal, undo)
            : onChange(
                goals.filter(({ id }) => id !== opened.id),
                undo,
              )
        }
        onClose={() => setOpened(undefined)}
      />
    ),
  }
}
