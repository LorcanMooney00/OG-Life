import { Fragment, useState, type ReactNode } from 'react'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { comingSoon } from '../lib/comingSoon'
import { addDays, dateFormat, formatClockTime, toYmd } from '../lib/date'
import type { Goal } from '../lib/goals'
import { attendee, useSpace } from '../lib/space'
import type { OpenBook } from './calendar/pages'
import { Icon } from './Design'
import { GoalLine } from './goals/GoalLine'
import { JustMe } from './goals/JustMe'
import { PlanLine } from './PlanLine'

const ROOM = 5
const shortDay = dateFormat({
  weekday: 'short',
  day: 'numeric',
})

/** What there is on the days to come. All of it can be ticked before its day. */
export function Upcoming({
  today,
  plans,
  goals,
  written,
  onGoalsChange,
  onFindEvenings,
  openBook,
}: {
  today: Date
  /** Soonest first. */
  plans: EventOccurrence[]
  goals: Goal[]
  /** Those written just now, which there is always room for. */
  written: string[]
  onGoalsChange: (goals: Goal[]) => void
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
    ...next.map((plan) => ({
      id: plan.event.id,
      date: plan.date,
      line: (when: ReactNode, fresh: boolean) => (
        <PlanLine
          plan={plan}
          when={when}
          note={[
            formatClockTime(plan.event.eventTime),
            space.partners.length > 0 &&
              plan.event.assignedTo &&
              attendee(plan.event, space),
          ]
            .filter(Boolean)
            .join(' · ')}
          fresh={fresh}
          open={() => openBook('calendar', plan.date)}
        />
      ),
    })),
    ...comingSoon(goals, today).map(({ goal, date }) => ({
      id: goal.id,
      date,
      line: (when: ReactNode, fresh: boolean) => (
        <GoalLine
          goal={goal}
          page={toYmd(date)}
          when={when}
          note={<JustMe goal={goal} />}
          fresh={fresh}
          onChange={(goal) =>
            onGoalsChange(
              goals.map((other) => (other.id === goal.id ? goal : other)),
            )
          }
          open={() => openBook('goals', date)}
        />
      ),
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
      {shown.map(({ id, date, line }, i) => {
        const again = +(shown[i - 1]?.date ?? 0) === +date
        return (
          <Fragment key={id}>
            {line(
              <>
                {again && <i aria-hidden="true">”</i>}
                <span className={again ? 'sr-only' : ''}>
                  {toYmd(date) === toYmd(tomorrow)
                    ? 'Tomorrow'
                    : shortDay(date)}
                </span>
              </>,
              written.includes(id),
            )}
          </Fragment>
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
