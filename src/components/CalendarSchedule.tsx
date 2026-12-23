import { useState } from 'react'
import { EventCheck } from './EventCheck'
import { useSpace, ownerTone, attendee } from '../lib/space'
import { repeats } from '../lib/calendarLabels'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { formatClockTime, formatLongDate, toYmd } from '../lib/date'
import type { CalendarEvent } from '../types'
import { Icon } from './Design'

type Edit = (event: CalendarEvent) => void

/** A circle drawn round a date in pen. It goes round once, then stays put. */
export function PenRing() {
  return (
    <svg
      className="cal-ring"
      viewBox="0 0 46 46"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        pathLength="1"
        d="M13.6 5.7Q18.9 4.2 21.7 4.4Q24.4 4.6 27 4.9Q29.7 5.3 32 6.5Q34.4 7.8 36.5 9.4Q38.6 11.1 40.1 13.3Q41.5 15.6 42.6 18.2Q43.6 20.7 43.7 23.5Q43.8 26.3 43.2 29.1Q42.5 31.8 40.9 34.1Q39.3 36.5 37.1 38.3Q34.9 40.1 32.3 41Q29.6 41.9 26.9 42Q24.2 42.1 21.6 41.7Q19.1 41.4 16.7 40.3Q14.4 39.3 12.2 38Q10 36.7 8.2 34.8Q6.5 32.8 5.4 30.4Q4.2 28.1 3.7 25.5Q3.2 22.9 3.4 20.1Q3.7 17.4 4.8 14.9Q6 12.4 8.1 10.6Q10.2 8.8 12.6 7.5Q14.9 6.2 17.5 5.9Q20.1 5.5 22.6 5.6Q25.2 5.7 27.5 6.6L29.8 7.4"
      />
    </svg>
  )
}

/** "Sam · until 21:00 · every week". Empty for an ordinary shared plan. */
function details(event: CalendarEvent, who: string | false) {
  const end = formatClockTime(event.endTime ?? null)
  const line = [
    who,
    end && 'until ' + end,
    event.recurrence !== 'none' && repeats[event.recurrence].toLowerCase(),
    event.isAnniversary && 'anniversary',
  ]
    .filter(Boolean)
    .join(' · ')
  return line.charAt(0).toUpperCase() + line.slice(1)
}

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
  // Most plans are for both, so only the others say who they are for.
  const named = space.partners.length > 0 && !!event.assignedTo
  const more = details(event, named && attendee(event, space))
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
          {more && <small>{more}</small>}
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
  const [showEarlier, setShowEarlier] = useState(false)
  const search = query.trim().toLocaleLowerCase()
  const all = days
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
  // The agenda opens at today. What has been and gone is one tap away.
  const coming = all.filter(({ key }) => key >= today)
  const earlier = all.length - coming.length
  const foldable = !showEmpty && !search && !!coming.length && earlier > 0
  const groups = foldable && !showEarlier ? coming : all
  if (!groups.length)
    return (
      <div className="empty-state" role="status">
        <Icon name={search ? 'search' : 'calendar'} size={26} />
        <p>
          {search ? 'No matching events this month.' : 'No events this month.'}
        </p>
      </div>
    )
  const list = groups.map(({ key, date, entries }) => (
    <section
      className="cal-group"
      data-past={key < today || undefined}
      data-empty={!entries.length || undefined}
      key={key}
    >
      <button
        className="cal-date"
        aria-current={today === key ? 'date' : undefined}
        aria-label={'Show ' + formatLongDate(date)}
        onClick={() => onSelect(date)}
      >
        <span className="cal-stamp">
          {today === key && <PenRing />}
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
  return (
    <>
      {foldable && (
        <button
          className="cal-earlier"
          aria-expanded={showEarlier}
          onClick={() => setShowEarlier(!showEarlier)}
        >
          {showEarlier ? 'Hide' : 'Show'} {earlier} earlier{' '}
          {earlier === 1 ? 'day' : 'days'}
        </button>
      )}
      {list}
    </>
  )
}
