import type { EventOccurrence } from '../lib/calendarOccurrences'
import { addDays, formatClockTime, toYmd } from '../lib/date'
import { tickId } from '../lib/eventChecks'
import { attendee, useSpace } from '../lib/space'
import type { OpenBook } from './calendar/pages'
import { Icon } from './Design'
import { PlanText } from './PlanLine'

const ROOM = 5
const shortDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
})

/** What is planned for the days to come. It gets its box on the day itself. */
export function Upcoming({
  today,
  plans,
  onFindEvenings,
  openBook,
}: {
  today: Date
  /** Soonest first. */
  plans: EventOccurrence[]
  onFindEvenings: () => void
  openBook: OpenBook
}) {
  const space = useSpace()
  const tomorrow = addDays(today, 1)
  // Only the next time of something that repeats, or it could fill the list.
  const next = plans.filter(
    ({ event }, i) => plans.findIndex((o) => o.event.id === event.id) === i,
  )
  const more = next.slice(ROOM)
  return (
    <section className="upcoming">
      <div className="week-heading">
        <h2>
          <button
            className="chapter"
            onClick={() => openBook('upcoming', tomorrow)}
          >
            <span className="underlined">Upcoming</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        <button className="ink-link" onClick={onFindEvenings}>
          Find free evenings
        </button>
      </div>
      {next.slice(0, ROOM).map(({ event, ymd, date }, i) => {
        const day = ymd === toYmd(tomorrow) ? 'Tomorrow' : shortDay.format(date)
        const again = next[i - 1]?.ymd === ymd
        const done = space.ticks.has(tickId(event, ymd))
        return (
          <div
            className="event-line"
            data-checked={done || undefined}
            key={event.id}
          >
            <button
              className="writing-line plan-line"
              onClick={() => openBook('calendar', date)}
            >
              <small>
                {again && <i aria-hidden="true">”</i>}
                <span className={again ? 'sr-only' : ''}>{day}</span>
              </small>
              <PlanText
                note={[
                  formatClockTime(event.eventTime),
                  space.partners.length > 0 &&
                    event.assignedTo &&
                    attendee(event, space),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              >
                {event.title}
              </PlanText>
              {done && <span className="sr-only">Done</span>}
            </button>
          </div>
        )
      })}
      {!next.length && (
        <p className="writing-line quiet-line">
          Nothing planned for the next two weeks.
        </p>
      )}
      {more.length > 0 && (
        <button
          className="ink-link"
          onClick={() => openBook('upcoming', more[0].date)}
        >
          See {more.length} more
        </button>
      )}
    </section>
  )
}
