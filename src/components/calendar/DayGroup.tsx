import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { formatLongDate, toYmd } from '../../lib/date'
import { everyWeek } from '../../lib/everyWeek'
import type { CalendarEvent } from '../../types'
import { Icon } from '../Design'
import { EventRow } from './EventRow'
import { PenRing } from './PenRing'

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const month = new Intl.DateTimeFormat(undefined, { month: 'long' })

/** One day in a list: its date, which opens it, and its plans. */
export function DayGroup({
  date,
  today,
  plans = [],
  named,
  often,
  onOpen,
  onAdd,
  onEdit,
}: {
  date: Date
  today: Date
  plans?: EventOccurrence[]
  /** With its month, for a day that is not among the others of it. */
  named?: boolean
  /** The plans that say how often they come. */
  often?: (plan: EventOccurrence) => boolean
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
        {ymd === now ? (
          <span>Today</span>
        ) : (
          named && <span>{month.format(date)}</span>
        )}
      </button>
      {plans.length ? (
        <div>
          {plans.map((plan) => (
            <EventRow
              key={plan.event.id}
              event={plan.event}
              ymd={ymd}
              pencil={everyWeek(plan)}
              often={often?.(plan)}
              onEdit={() => onEdit(plan.event, date)}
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
