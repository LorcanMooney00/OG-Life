import { countOf, thingOn, type Dated } from '../lib/byDay'
import { formatClockTime, toYmd } from '../lib/date'
import type { Reminders } from '../lib/reminderList'
import { dayOf, type Reminder } from '../lib/reminders'
import { attendee, useSpace } from '../lib/space'
import type { OpenBook } from './calendar/pages'
import { Chapter } from './Chapter'
import { PlanLine } from './PlanLine'
import { ReminderLine } from './reminders/ReminderLine'

/** Room for what is overdue, and then for what is on today. */
const ROOM = [3, 4]

/** What there is today on the Overview, after what is still to be done. */
export function TodayLines({
  today,
  things,
  written,
  ready,
  failed,
  reminders,
  onOpenReminder,
  openBook,
}: {
  today: Date
  things: Dated[]
  /** Those written just now, which there is always room for. */
  written: string[]
  ready: boolean
  failed: boolean
  reminders: Reminders
  onOpenReminder: (reminder: Reminder) => void
  openBook: OpenBook
}) {
  const space = useSpace()
  const isFirst = (on: Dated) => 'first' in on && on.first
  const shown = [
    ...things.filter(isFirst).slice(0, ROOM[0]),
    ...things
      .filter((on) => !isFirst(on))
      .filter((on, i) => i < ROOM[1] || written.includes(thingOn(on).id)),
  ]
  // The calendar has every reminder on its own day, so not all of these.
  const isMixed = things.some(
    (on) => 'reminder' in on && dayOf(on.reminder) !== toYmd(today),
  )
  const openDay = () => openBook(isMixed ? 'upcoming' : 'calendar', today)
  return (
    <section>
      <Chapter
        title="Today"
        meta={ready ? countOf(things) : ''}
        open={() => openBook('calendar', today)}
      />
      {!ready ? (
        <p className="writing-line">
          {failed ? 'Your agenda couldn’t be loaded.' : 'Loading events…'}
        </p>
      ) : (
        <div className="daily-lines">
          {shown.map((on) =>
            'event' in on ? (
              <PlanLine
                key={on.event.id}
                plan={on}
                when={formatClockTime(on.event.eventTime) ?? 'All day'}
                note={space.partners.length > 0 && attendee(on.event, space)}
                open={() => openBook('calendar', on.date)}
              />
            ) : (
              <ReminderLine
                key={thingOn(on).id}
                on={on}
                fresh={written.includes(on.reminder.id)}
                reminders={reminders}
                onOpen={onOpenReminder}
              />
            ),
          )}
          {shown.length < things.length && (
            <button className="ink-link" onClick={openDay}>
              See all {things.length}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
