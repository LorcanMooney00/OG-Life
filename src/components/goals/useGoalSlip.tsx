import { useEffect, useRef, useState } from 'react'
import type { Goal } from '../../lib/goals'
import { AlertSheet } from './AlertSheet'
import { focusHeading } from './focusHeading'
import { GoalSheet } from './GoalSheet'

/** The slip a goal is changed on when its words are pressed, or its bell. */
export function useGoalSlip({
  goals,
  date,
  today,
  onChange,
  onMoved,
}: {
  goals: Goal[]
  /** The day the book is open on. */
  date: Date
  today: Date
  onChange: (goals: Goal[], undo?: string) => void
  /** It is to be found in another place than it was. */
  onMoved: (goal: Goal) => void
}) {
  const [{ id, bell }, setSlip] = useState<{ id?: string; bell?: boolean }>({})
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

  function save([changed]: Goal[], undo?: string) {
    onChange(
      goals.flatMap((goal) => (goal.id === id ? (changed ?? []) : goal)),
      undo,
    )
    if (!changed) return
    last.current = changed
    const when = ({ kind, start, repeat }: Goal) => kind + start + repeat
    if (when(changed) !== when(opened!)) onMoved(changed)
  }

  const slip = { goal: opened, onClose: () => setSlip({}) }
  return {
    open: (goal: Goal) => setSlip({ id: goal.id }),
    openBell: (goal: Goal) => setSlip({ id: goal.id, bell: true }),
    slip:
      id &&
      (bell ? (
        <AlertSheet
          {...slip}
          now={today}
          onChange={(goal, undo) => save([goal], undo)}
        />
      ) : (
        <GoalSheet {...slip} date={date} onChange={save} />
      )),
  }
}
