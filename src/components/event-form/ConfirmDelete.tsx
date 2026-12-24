import { useNow } from '../../hooks/useNow'
import { parseYmd } from '../../lib/date'
import { whichWeek } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { Sheet, SheetClose } from '../Design'

/** Asks once more, as an event can take a whole series and its ticks along. */
export function ConfirmDelete({
  event,
  title,
  anyDay,
  noun,
  onDelete,
  onClose,
}: {
  event: CalendarEvent
  /** As it is on the form. */
  title: string
  anyDay: boolean
  noun: string
  onDelete: () => void
  onClose: () => void
}) {
  const now = useNow()
  return (
    <Sheet title={'Delete ' + noun + '?'} onClose={onClose}>
      <h2>Delete {noun}?</h2>
      <p className="empty-line">
        {event.recurrence !== 'none' && !anyDay && 'All occurrences of '}“
        {title}” will be removed from{' '}
        {!anyDay
          ? 'your shared calendar'
          : event.recurrence !== 'none'
            ? 'every week'
            : whichWeek(parseYmd(event.eventDate), now)}
        .
      </p>
      <div className="field-pair">
        <SheetClose className="secondary">Cancel</SheetClose>
        <button className="danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </Sheet>
  )
}
