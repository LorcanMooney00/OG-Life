import { countOf, shortDay, thingOn, type Dated } from '../lib/byDay'
import { formatClockTime, hasHalfDays, toYmd } from '../lib/date'
import type { Reminders } from '../lib/reminderList'
import { dayOf, type Reminder } from '../lib/reminders'
import { attendee, useSpace } from '../lib/space'
import type { OpenBook } from './calendar/pages'
import { Chapter } from './Chapter'
import { PlanLine } from './PlanLine'
import { ReminderLine } from './reminders/ReminderLine'

/** What there is today, if anything, after what is still to be done. */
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
  if (ready && !things.length) return null
  const shown = shortDay(things, written)
  // The calendar has every reminder on its own day, so not all of these.
  const isMixed = things.some(
    (on) => 'reminder' in on && dayOf(on.reminder) !== toYmd(today),
  )
  const openDay = () => openBook(isMixed ? 'agenda' : 'calendar', today)
  return (
    <section data-pen="blue">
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
        <div className="daily-lines" data-half-days={hasHalfDays || undefined}>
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
