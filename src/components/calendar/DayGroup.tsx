import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { formatLongDate, toYmd } from '../../lib/date'
import type { CalendarEvent } from '../../types'
import { Icon } from '../Design'
import { EventRow } from './EventRow'
import { PenRing } from './PenRing'

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })

/** One day in a list: its date, which opens it, and its plans. */
export function DayGroup({
  date,
  today,
  plans = [],
  onOpen,
  onAdd,
  onEdit,
}: {
  date: Date
  today: Date
  plans?: EventOccurrence[]
  onOpen: (date: Date) => void
  onAdd: (date: Date) => void
  onEdit: (event: CalendarEvent, date: Date) => void
}) {
  const ymd = toYmd(date)
  const now = toYmd(today)
  return (
    <section
      className="cal-group"
      data-day={ymd}
      data-past={ymd < now || undefined}
      data-empty={!plans.length || undefined}
    >
      <button
        className="cal-date"
        aria-current={ymd === now ? 'date' : undefined}
        aria-label={'Show ' + formatLongDate(date)}
        onClick={() => onOpen(date)}
      >
        <span className="cal-stamp">
          {ymd === now && <PenRing />}
          <small>{weekday.format(date)}</small>
          {date.getDate()}
        </span>
        {ymd === now && <span>Today</span>}
      </button>
      {plans.length ? (
        <div>
          {plans.map(({ event }) => (
            <EventRow
              key={event.id}
              event={event}
              ymd={ymd}
              onEdit={() => onEdit(event, date)}
            />
          ))}
        </div>
      ) : (
        <p className="sr-only">No events</p>
      )}
      <button
        className="cal-group-add"
        onClick={() => onAdd(date)}
        aria-label={'Add event on ' + formatLongDate(date)}
      >
        <Icon name="plus" size={18} />
      </button>
    </section>
  )
}

/** What has been and gone waits behind one line until it is asked for. */
export function Earlier({
  days,
  shown,
  onToggle,
}: {
  days: number
  shown: boolean
  onToggle: () => void
}) {
  return (
    <button className="cal-earlier" aria-expanded={shown} onClick={onToggle}>
      {shown ? 'Hide' : 'Show'} {days} earlier {days === 1 ? 'day' : 'days'}
    </button>
  )
}
