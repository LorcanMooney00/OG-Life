import { useState } from 'react'
import { EventCheck } from './EventCheck'
import { useSpace, ownerTone, attendee } from '../lib/space'
import { mondayOf } from '../lib/calendarGrid'
import { atAGlance, details } from '../lib/calendarLabels'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import {
  addDays,
  formatClockTime,
  formatLongDate,
  parseYmd,
  toYmd,
} from '../lib/date'
import { weekDates, weekLabel } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import { Icon } from './Design'
import { WeekLeft } from './WeekLeft'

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

type ScheduleProps = {
  days: Date[]
  byDay: Map<string, EventOccurrence[]>
  /** What is to be done some time in a week. Only the agenda says so here. */
  plansIn?: (monday: Date) => EventOccurrence[]
  today: string
  query: string
  onSelect: (date: Date) => void
  onOpenWeek: (date: Date) => void
  onAdd: (date: Date, forWeek?: boolean) => void
  onEdit: (event: CalendarEvent, date: Date) => void
}

export function CalendarSchedule({
  days,
  byDay,
  plansIn,
  today,
  query,
  onSelect,
  onOpenWeek,
  onAdd,
  onEdit,
}: ScheduleProps) {
  const [showEarlier, setShowEarlier] = useState(false)
  const search = query.trim().toLocaleLowerCase()
  const group = (date: Date, all: EventOccurrence[] = [], week = false) => ({
    date,
    week,
    last: toYmd(week ? addDays(date, 6) : date),
    entries: all.filter(
      ({ event }) =>
        !search ||
        (event.title + ' ' + event.notes).toLocaleLowerCase().includes(search),
    ),
  })
  const all = days
    .flatMap((date, i) => {
      const day = group(date, byDay.get(toYmd(date)))
      // What has no day of its own goes before the first one of its week.
      if (!plansIn || (i && date.getDay() !== 1)) return [day]
      const monday = mondayOf(date)
      return [group(monday, plansIn(monday), true), day]
    })
    .filter(({ entries }) => !plansIn || entries.length)
  // Both open at today. What has been and gone is one tap away.
  const coming = all.filter(({ last }) => last >= today)
  const gone = all.filter(({ last }) => last < today)
  const foldable = !search && !!coming.length && !!gone.length
  const groups = foldable && !showEarlier ? coming : all
  if (!groups.length)
    return (
      <div className="empty-state" role="status">
        <p>
          {search ? 'No matching events this month.' : 'No events this month.'}
        </p>
      </div>
    )
  const goneDays = gone.filter(({ week }) => !week).length
  const list = groups.map(({ date, week, last, entries }) => {
    const current = !week && last === today
    return (
      <section
        className="cal-group"
        data-past={last < today || undefined}
        data-empty={!entries.length || undefined}
        data-week={week || undefined}
        key={last + week}
      >
        {!week ? (
          <button
            className="cal-date"
            aria-current={current ? 'date' : undefined}
            aria-label={'Show ' + formatLongDate(date)}
            onClick={() => onSelect(date)}
          >
            <span className="cal-stamp">
              {current && <PenRing />}
              <small>
                {date.toLocaleDateString(undefined, { weekday: 'short' })}
              </small>
              {date.getDate()}
            </span>
            {current && <span>Today</span>}
          </button>
        ) : search ? (
          <button
            className="cal-date"
            aria-label={'Show ' + weekLabel(date)}
            onClick={() => onOpenWeek(date)}
          >
            <b>Any day</b> <small>{weekDates(date, 'short')}</small>
          </button>
        ) : (
          // The same few things come round every week, so they are only counted.
          <WeekLeft
            plans={entries}
            date={date}
            today={parseYmd(today)}
            onOpen={onOpenWeek}
          />
        )}
        {!entries.length ? (
          <p className="sr-only">No events</p>
        ) : (
          (!week || search) && (
            <div className={week ? 'cal-todos' : undefined}>
              {entries.map(({ event, ymd }) => (
                <EventRow
                  ymd={ymd}
                  event={event}
                  key={event.id}
                  onEdit={() => onEdit(event, date)}
                />
              ))}
            </div>
          )
        )}
        <button
          className="cal-group-add"
          onClick={() => onAdd(date, week)}
          aria-label={
            week
              ? 'Add to-do for ' + weekLabel(date)
              : 'Add event on ' + formatLongDate(date)
          }
        >
          <Icon name="plus" size={18} />
        </button>
      </section>
    )
  })
  return (
    <>
      {foldable && (
        <button
          className="cal-earlier"
          aria-expanded={showEarlier}
          onClick={() => setShowEarlier(!showEarlier)}
        >
          {showEarlier ? 'Hide' : 'Show'} {goneDays || gone.length} earlier{' '}
          {goneDays ? 'day' : 'week'}
          {(goneDays || gone.length) === 1 ? '' : 's'}
        </button>
      )}
      {list}
    </>
  )
}
