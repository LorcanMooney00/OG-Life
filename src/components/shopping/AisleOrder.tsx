import { useState } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Active,
  type Over,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { haptic } from '../../lib/haptics'
import { aisles, type AisleId } from '../../lib/shopping/aisles'
import { inOrder } from '../../lib/shopping/byAisle'
import { useSpace } from '../../lib/space'
import { Sheet, SheetClose } from '../Design'

function AisleLine({ id, name }: { id: AisleId; name: string }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })
  return (
    <li
      ref={setNodeRef}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {name}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={'Move ' + name}
      >
        {/* Three strokes of the pen to hold a line by. */}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4.2 7.3Q8.1 6.5 12 6.9Q16.2 7.4 19.6 6.6M4.6 12.2Q8.4 12.7 12.2 12.1Q16 11.6 20.1 12.2M4 17.4Q8.3 16.8 12 17.2Q15.8 17.6 19.3 16.9" />
        </svg>
      </button>
    </li>
  )
}

/** The aisles one under the other, to put in the order of someone's own shop. */
export function AisleOrder({ onClose }: { onClose: () => void }) {
  const { prefs, customize } = useSpace()
  const [failed, setFailed] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Firefox puts an aisle back if it is dropped while the slip still glides.
      scrollBehavior: 'auto',
    }),
  )
  const lines = inOrder(prefs.aisleOrder)
  const order = lines.map(({ id }) => id)
  const keep = (aisleOrder?: AisleId[]) => setFailed(!customize({ aisleOrder }))
  /** "Bakery, 2 of 15" */
  const place = ({ id }: Active, over: Active | Over | null) => {
    const at = order.indexOf((over?.id ?? id) as AisleId) + 1
    return `${lines.find((aisle) => aisle.id === id)?.name}, ${at} of ${order.length}`
  }
  return (
    <Sheet title="Order of the aisles" onClose={onClose}>
      <div className="aisle-order">
        <div className="sheet-heading">
          <h2>Order of the aisles</h2>
          <SheetClose>Done</SheetClose>
        </div>
        <p>
          Drag them into the order you walk your shop. This is kept on this
          device.
        </p>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          accessibility={{
            screenReaderInstructions: {
              draggable:
                'Press the space bar to pick it up, the arrow keys to move it, and the space bar again to put it down. Escape puts it back.',
            },
            announcements: {
              onDragStart: ({ active }) => 'Holding ' + place(active, active),
              onDragOver: ({ active, over }) =>
                'Holding ' + place(active, over),
              onDragEnd: ({ active, over }) =>
                'Put down ' + place(active, over),
              onDragCancel: ({ active }) => 'Put back ' + place(active, active),
            },
          }}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return
            const from = order.indexOf(active.id as AisleId)
            keep(arrayMove(order, from, order.indexOf(over.id as AisleId)))
            haptic()
          }}
        >
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ol>
              {lines.map((aisle) => (
                <AisleLine key={aisle.id} {...aisle} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        {aisles.some(({ id }, i) => id !== order[i]) && (
          <button
            type="button"
            className="text-action"
            onClick={() => keep(undefined)}
          >
            Back to the usual order
          </button>
        )}
        {failed && (
          <p className="notice error" role="alert">
            That order couldn’t be kept, as the storage on this device is full.
          </p>
        )}
      </div>
    </Sheet>
  )
}
