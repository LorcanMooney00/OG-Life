import { Fragment, useState, type ReactNode } from 'react'
import { thingOn, type Dated } from '../lib/byDay'
import { comingSoon } from '../lib/comingSoon'
import { addDays, dateFormat, formatClockTime, toYmd } from '../lib/date'
import type { Goal } from '../lib/goals'
import type { Reminders } from '../lib/reminderList'
import type { Reminder } from '../lib/reminders'
import { attendee, useSpace } from '../lib/space'
import { Flag } from './board/Flag'
import type { OpenBook } from './calendar/pages'
import { Icon } from './Design'
import { GoalLine } from './goals/GoalLine'
import { JustMe } from './goals/JustMe'
import { PlanLine } from './PlanLine'
import { ReminderLine } from './reminders/ReminderLine'

const ROOM = 5
const shortDay = dateFormat({
  weekday: 'short',
  day: 'numeric',
})

/** What there is on the days to come, if anything. All of it can be ticked now. */
export function Upcoming({
  today,
  plans,
  goals,
  reminders,
  written,
  onGoalsChange,
  onOpenReminder,
  onFindEvenings,
  openBook,
}: {
  today: Date
  /** Soonest first. */
  plans: Dated[]
  goals: Goal[]
  reminders: Reminders
  /** Those written just now, which there is always room for. */
  written: string[]
  onGoalsChange: (goals: Goal[]) => void
  onOpenReminder: (reminder: Reminder) => void
  onFindEvenings: () => void
  openBook: OpenBook
}) {
  const space = useSpace()
  const [all, setAll] = useState(false)
  const tomorrow = addDays(today, 1)
  // Only the next time of something that repeats, or it could fill the list.
  const next = plans.filter(
    (on, i) => plans.findIndex((o) => thingOn(o).id === thingOn(on).id) === i,
  )
  const rows = [
    ...next.map((on) => ({
      id: thingOn(on).id,
      date: on.date,
      line: (when: ReactNode, fresh: boolean) =>
        'event' in on ? (
          <PlanLine
            plan={on}
            when={when}
            note={[
              formatClockTime(on.event.eventTime),
              space.partners.length > 0 &&
                on.event.assignedTo &&
                attendee(on.event, space),
            ]
              .filter(Boolean)
              .join(' · ')}
            fresh={fresh}
            open={() => openBook('calendar', on.date)}
          />
        ) : (
          <ReminderLine
            on={on}
            when={when}
            fresh={fresh}
            reminders={reminders}
            onOpen={onOpenReminder}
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
  if (!rows.length) return null
  const shown = rows.filter(
    ({ id }, i) => all || i < ROOM || written.includes(id),
  )
  return (
    <>
      <Flag to="up">{`Upcoming · ${rows.length}`}</Flag>
      <section className="upcoming" data-pen="blue">
        <div className="week-heading">
          <h2>
            <button
              className="chapter"
              onClick={() => openBook('agenda', today)}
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
    </>
  )
}
