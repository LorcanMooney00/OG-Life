import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ShoppingItem } from '../../types'
import { Icon } from '../Design'
import { IconGrip } from './ShoppingIcons'

type Props = {
  item: ShoppingItem
  onToggle: () => void
  onOpenEdit: () => void
  /** When false, the grip handle is hidden and `useSortable` is disabled. */
  draggable: boolean
}

/**
 * One “To buy” row. Wraps `useSortable` so drag-to-reorder works inside the
 * surrounding `SortableContext` — the listeners are attached only to the grip
 * handle on the right, which means tapping the checkbox or row body still
 * tick-offs / opens edit cleanly without engaging a drag.
 */
export function ShoppingRow({ item, onToggle, onOpenEdit, draggable }: Props) {
  const sortable = useSortable({ id: item.id, disabled: !draggable })
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = sortable

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
    boxShadow: isDragging
      ? '0 16px 32px rgba(0,0,0,0.45), 0 4px 12px rgba(0,0,0,0.35)'
      : undefined,
    backgroundColor: isDragging ? 'var(--surface)' : undefined,
    borderRadius: isDragging ? 10 : undefined,
  }

  return (
    <li data-shop-row="" ref={setNodeRef} style={style}>
      <button
        type="button"
        onClick={onToggle}
        className="check-item"
        aria-label={`Mark ${item.name} as bought`}
      >
        <span />
      </button>
      <button type="button" onClick={onOpenEdit} className="shop-item">
        <b>{item.name}</b>
        {item.quantity && item.quantity !== '1' && (
          <small>{item.quantity}</small>
        )}
        {!draggable && <Icon name="next" size={15} />}
      </button>
      {draggable ? (
        <button
          type="button"
          aria-label={`Reorder ${item.name}`}
          // touch-none stops the browser from scrolling while @dnd-kit is dragging.
          className="flex min-h-[48px] min-w-[44px] shrink-0 cursor-grab items-center justify-center pr-2 text-muted active:cursor-grabbing touch-none"
          {...attributes}
          {...listeners}
        >
          <IconGrip className="h-5 w-5" />
        </button>
      ) : null}
    </li>
  )
}
