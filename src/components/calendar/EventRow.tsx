import { atAGlance, details } from '../../lib/calendarLabels'
import { formatClockTime } from '../../lib/date'
import { attendee, ownerTone, useSpace } from '../../lib/space'
import type { CalendarEvent } from '../../types'
import { EventCheck } from '../EventCheck'

/** A plan with its box to tick. Pressing its name opens its form. */
export function EventRow({
  event,
  ymd,
  onEdit,
}: {
  event: CalendarEvent
  ymd: string
  onEdit: (event: CalendarEvent) => void
}) {
  const space = useSpace()
  // Most plans are for both, so only the others say who they are for.
  const who =
    space.partners.length > 0 && !!event.assignedTo && attendee(event, space)
  const seen = atAGlance(event, who)
  return (
    <EventCheck event={event} ymd={ymd}>
      <button
        className="cal-event"
        data-plan={event.id}
        data-kind={ownerTone(event, space)}
        onClick={() => onEdit(event)}
      >
        {!event.forWeek && (
          <span className="cal-time">
            {formatClockTime(event.eventTime) ?? (
              <span className="sr-only">All day</span>
            )}
          </span>
        )}
        <span className="cal-description">
          <b>{event.title}</b> {seen && <small>{seen}</small>}
          {/* How often is on its form, a tap away. */}
          <span className="sr-only">
            {details(event, who).slice(seen.length)}
          </span>
          {event.notes && <span className="cal-note">{event.notes}</span>}
        </span>
      </button>
    </EventCheck>
  )
}
