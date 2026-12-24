import { useSortable } from '@dnd-kit/sortable'
import type { ReactNode } from 'react'
import type { Goal } from '../../lib/goals'

/** A line with a grip in the margin, to put it in another place by. */
export function MovableGoal({
  goal,
  alone,
  children,
}: {
  goal: Goal
  /** There is nothing to put it above or below. */
  alone: boolean
  children: ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: goal.id, disabled: alone })
  return (
    <div
      ref={setNodeRef}
      className="goal-row"
      data-dragging={isDragging || undefined}
      style={{
        transform: transform ? `translateY(${transform.y}px)` : undefined,
        transition,
      }}
    >
      {children}
      {!alone && (
        <button
          className="goal-grip"
          {...attributes}
          {...listeners}
          aria-label={'Move ' + goal.title}
        >
          <svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true">
            <path d="M10.2 3.4Q9.6 12 10 20.4M5.6 7.8Q8.4 5.8 10.3 3.1Q11.8 5.9 14.6 7.6M5.4 16.3Q8.3 18 10 20.8Q11.9 18 14.7 16.1" />
          </svg>
        </button>
      )}
    </div>
  )
}
