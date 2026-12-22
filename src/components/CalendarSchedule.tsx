import { EventCheck } from './EventCheck'
import { useSpace, ownerTone, attendee } from '../lib/space'
import { repeats } from '../lib/calendarLabels'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { formatClockTime, formatLongDate, toYmd } from '../lib/date'
import type { CalendarEvent } from '../types'
import { Icon } from './Design'

type Edit = (event: CalendarEvent) => void

export function EventRow({
  event,
  ymd,
  onEdit,
}: {
  event: CalendarEvent
  ymd: string
  onEdit: Edit
}) {
  const space = useSpace()
  return (
    <EventCheck event={event} ymd={ymd}>
      <button
        className="cal-event"
        data-kind={ownerTone(event, space)}
        onClick={() => onEdit(event)}
      >
        <span className="cal-time">
          {formatClockTime(event.eventTime) ?? 'All day'}
        </span>
        <span className="cal-description">
          <b>{event.title}</b>
          {(space.partners.length > 0 || event.endTime) && (
            <small>
              {space.partners.length > 0 && attendee(event, space)}
              {event.endTime &&
                (space.partners.length ? ' · until ' : 'Until ') +
                  formatClockTime(event.endTime)}
            </small>
          )}
          {event.isAnniversary && (
            <small>
              <Icon name="heart" size={13} /> Anniversary
            </small>
          )}
          {event.recurrence !== 'none' && (
            <small>
              <Icon name="repeat" size={13} />
              {repeats[event.recurrence]}
            </small>
          )}
          {event.notes && <span className="cal-note">{event.notes}</span>}
        </span>
      </button>
    </EventCheck>
  )
}

type ScheduleProps = {
  days: Date[]
  byDay: Map<string, EventOccurrence[]>
  showEmpty: boolean
  today: string
  query: string
  onSelect: (date: Date) => void
  onAdd: (date: Date) => void
  onEdit: Edit
}

export function CalendarSchedule({
  days,
  byDay,
  showEmpty,
  today,
  query,
  onSelect,
  onAdd,
  onEdit,
}: ScheduleProps) {
  const search = query.trim().toLocaleLowerCase()
  const groups = days
    .map((date) => {
      const key = toYmd(date)
      const entries = (byDay.get(key) ?? []).filter(
        ({ event }) =>
          !search ||
          (event.title + ' ' + event.notes)
            .toLocaleLowerCase()
            .includes(search),
      )
      return { key, date, entries }
    })
    .filter((day) => showEmpty || day.entries.length)
  if (!groups.length)
    return (
      <div className="empty-state" role="status">
        <Icon name={search ? 'search' : 'calendar'} size={26} />
        <p>
          {search ? 'No matching events this month.' : 'No events this month.'}
        </p>
      </div>
    )
  return groups.map(({ key, date, entries }) => (
    <section className="cal-group" key={key}>
      <button
        className="cal-date"
        aria-current={today === key ? 'date' : undefined}
        aria-label={'Show ' + formatLongDate(date)}
        onClick={() => onSelect(date)}
      >
        <span className="cal-stamp">
          <small>
            {date.toLocaleDateString(undefined, { weekday: 'short' })}
          </small>
          {date.getDate()}
        </span>
        <span>
          {today === key
            ? 'Today'
            : date.toLocaleDateString(undefined, { month: 'short' })}
        </span>
      </button>
      <div>
        {entries.length ? (
          entries.map(({ event }) => (
            <EventRow ymd={key} event={event} key={event.id} onEdit={onEdit} />
          ))
        ) : (
          <button className="cal-free" onClick={() => onAdd(date)}>
            No events
          </button>
        )}
      </div>
      <button
        className="cal-group-add"
        onClick={() => onAdd(date)}
        aria-label={'Add event on ' + formatLongDate(date)}
      >
        <Icon name="plus" size={18} />
      </button>
    </section>
  ))
}
