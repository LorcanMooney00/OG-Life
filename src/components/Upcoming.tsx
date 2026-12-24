import { useState } from 'react'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { comingSoon } from '../lib/comingSoon'
import { addDays, dateFormat, formatClockTime, toYmd } from '../lib/date'
import { tickId } from '../lib/eventChecks'
import type { Goal } from '../lib/goals'
import { attendee, useSpace } from '../lib/space'
import type { OpenBook } from './calendar/pages'
import { Icon } from './Design'
import { JustMe } from './goals/JustMe'
import { PlanText } from './PlanLine'

const ROOM = 5
const shortDay = dateFormat({
  weekday: 'short',
  day: 'numeric',
})

/** What there is on the days to come. It gets its box on the day itself. */
export function Upcoming({
  today,
  plans,
  goals,
  written,
  onFindEvenings,
  openBook,
}: {
  today: Date
  /** Soonest first. */
  plans: EventOccurrence[]
  goals: Goal[]
  /** Those written just now, which there is always room for. */
  written: string[]
  onFindEvenings: () => void
  openBook: OpenBook
}) {
  const space = useSpace()
  const [all, setAll] = useState(false)
  const tomorrow = addDays(today, 1)
  // Only the next time of something that repeats, or it could fill the list.
  const next = plans.filter(
    ({ event }, i) => plans.findIndex((o) => o.event.id === event.id) === i,
  )
  const rows = [
    ...next.map(({ event, ymd, date }) => ({
      id: event.id,
      name: event.title,
      date,
      note: [
        formatClockTime(event.eventTime),
        space.partners.length > 0 && event.assignedTo && attendee(event, space),
      ]
        .filter(Boolean)
        .join(' · '),
      done: space.ticks.has(tickId(event, ymd)),
      open: () => openBook('calendar', date),
    })),
    ...comingSoon(goals, today).map(({ goal, date }) => ({
      id: goal.id,
      name: goal.title,
      date,
      note: <JustMe goal={goal} />,
      done: false,
      open: () => openBook('goals', date),
    })),
  ].sort((a, b) => +a.date - +b.date)
  const shown = rows.filter(
    ({ id }, i) => all || i < ROOM || written.includes(id),
  )
  return (
    <section className="upcoming">
      <div className="week-heading">
        <h2>
          <button
            className="chapter"
            onClick={() => openBook('upcoming', today)}
          >
            <span className="underlined">Upcoming</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        <button className="ink-link" onClick={onFindEvenings}>
          Find free evenings
        </button>
      </div>
      {shown.map(({ id, name, date, note, done, open }, i) => {
        const again = +(shown[i - 1]?.date ?? 0) === +date
        return (
          <div
            key={id}
            className="event-line"
            data-plan={id}
            data-checked={done || undefined}
          >
            <button
              className="writing-line plan-line"
              data-fresh={written.includes(id) || undefined}
              onClick={open}
            >
              <small>
                {again && <i aria-hidden="true">”</i>}
                <span className={again ? 'sr-only' : ''}>
                  {toYmd(date) === toYmd(tomorrow)
                    ? 'Tomorrow'
                    : shortDay(date)}
                </span>
              </small>
              <PlanText note={note}>{name}</PlanText>
              {done && <span className="sr-only">Done</span>}
            </button>
          </div>
        )
      })}
      {!rows.length && (
        <p className="writing-line quiet-line">
          Nothing planned for the next two weeks.
        </p>
      )}
      {(all || shown.length < rows.length) && (
        <button
          className="ink-link"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'See fewer' : `See ${rows.length - shown.length} more`}
        </button>
      )}
    </section>
  )
}
