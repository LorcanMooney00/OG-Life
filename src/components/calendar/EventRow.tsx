import { atAGlance, details } from '../../lib/calendarLabels'
import { formatClockTime } from '../../lib/date'
import { attendee, ownerTone, useSpace } from '../../lib/space'
import type { CalendarEvent } from '../../types'
import { EventCheck } from '../EventCheck'

/** A plan with its box to tick. Pressing its name opens its form. */
export function EventRow({
  event,
  ymd,
  pencil,
  often,
  onEdit,
}: {
  event: CalendarEvent
  ymd: string
  /** For what comes round every week. */
  pencil?: boolean
  /** Says how often it comes, which is on its form, a tap away, otherwise. */
  often?: boolean
  onEdit: (event: CalendarEvent) => void
}) {
  const space = useSpace()
  // Most plans are for both, so only the others say who they are for.
  const who =
    space.partners.length > 0 && !!event.assignedTo && attendee(event, space)
  const all = details(event, who)
  const seen = often ? all : atAGlance(event, who)
  return (
    <EventCheck event={event} ymd={ymd}>
      <button
        className="cal-event"
        data-plan={event.id}
        data-kind={ownerTone(event, space)}
        data-pencil={pencil || undefined}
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
          <span className="sr-only">{all.slice(seen.length)}</span>
          {event.notes && <span className="cal-note">{event.notes}</span>}
        </span>
      </button>
    </EventCheck>
  )
}
