import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import type { ReactNode } from 'react'
import { placeBetween, type Goal } from '../../lib/goals'

/** Lets the lines of a list be dragged, or moved with the arrow keys. */
export function GoalOrder({
  goals,
  onChange,
  children,
}: {
  goals: Goal[]
  /** Given the one goal that was moved. */
  onChange: (goal: Goal) => void
  children: ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Firefox puts a goal back if it is dropped while the page still glides.
      scrollBehavior: 'auto',
    }),
  )
  const placeOf = (id: UniqueIdentifier) => goals.findIndex((g) => g.id === id)
  const name = (id: UniqueIdentifier) => goals[placeOf(id)].title
  const place = (id: UniqueIdentifier) =>
    `line ${placeOf(id) + 1} of ${goals.length}`
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => 'Picked up ' + name(active.id),
          onDragOver: ({ active, over }) =>
            over ? `${name(active.id)}, ${place(over.id)}` : undefined,
          onDragEnd: ({ active, over }) =>
            `Put ${name(active.id)} down${over ? ' on ' + place(over.id) : ''}`,
          onDragCancel: ({ active }) => name(active.id) + ' is back in place',
        },
      }}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return
        const at = placeOf(over.id)
        const order = arrayMove(goals, placeOf(active.id), at)
        onChange({
          ...order[at],
          position: placeBetween(order[at - 1], order[at + 1]),
        })
      }}
    >
      <SortableContext items={goals} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  )
}
