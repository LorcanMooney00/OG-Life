import { useState, type FormEvent } from 'react'
import { useNow } from '../hooks/useNow'
import { formatLongDate, parseYmd } from '../lib/date'
import { dueAt, newReminder, type Reminder } from '../lib/reminders'
import { useSpace } from '../lib/space'
import { whichWeek } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import { Sheet } from './Design'
import { ConfirmDelete } from './event-form/ConfirmDelete'
import { EventDates } from './event-form/EventDates'
import { EventOrReminder } from './event-form/EventOrReminder'
import { EventRepeat } from './event-form/EventRepeat'
import { ReminderFields } from './event-form/ReminderFields'
import { SlipTop } from './event-form/SlipTop'
import { useAsReminder } from './event-form/useAsReminder'
import { useEventDraft } from './event-form/useEventDraft'

/** The form of an event, and of anything new that has a day. */
export function EventSheet({
  date,
  startTime,
  forWeek,
  event,
  reminder,
  onSave,
  onRemind,
  onDelete,
  onClose,
}: {
  date: string
  startTime?: string
  /** Start with something to do on any day of that week. */
  forWeek?: boolean
  event?: CalendarEvent
  /** Start with a reminder. */
  reminder?: boolean
  /** `opened` is what it would have saved before anything was changed. */
  onSave: (event: CalendarEvent, opened: CalendarEvent) => void
  /** Where it can be a reminder as well, this saves one. */
  onRemind?: (reminder: Reminder) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const { partners } = useSpace()
  const now = useNow()
  const form = useEventDraft({ date, startTime, forWeek, event })
  const { draft, change, anyDay, plan, next } = form
  const { when, setWhen, choose } = useAsReminder(form, !!reminder)
  const [confirming, setConfirming] = useState(false)
  const noun = when ? 'reminder' : anyDay ? 'to-do' : 'event'
  const heading = (event ? 'Edit ' : 'New ') + noun
  const remindTo = partners.length ? 'Remind us to' : 'Remind me to'
  const remove = () => {
    onDelete?.()
    onClose()
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!next.title) return
    if (when) onRemind!(newReminder(next.title, dueAt(when.ymd, when.time)))
    else onSave(next, form.original)
    onClose()
  }
  return (
    <>
      <Sheet
        title={heading}
        onClose={onClose}
        unsaved={when ? !!next.title : form.unsaved}
      >
        <form
          className="form-stack event-form"
          data-any-day={anyDay || undefined}
          onSubmit={save}
        >
          <SlipTop
            heading={heading}
            noun={noun}
            canSave={!!next.title && (!!when || !form.endsTooEarly)}
            label={when ? remindTo : anyDay ? 'To-do' : 'Event title'}
            placeholder={
              when
                ? remindTo + '…'
                : anyDay
                  ? 'What needs doing?'
                  : 'Event title'
            }
            maxLength={500}
            words={draft.title}
            onWords={(title) => change({ title })}
          >
            {onRemind && (
              <EventOrReminder isReminder={!!when} onChange={choose} />
            )}
            {event && event.recurrence !== 'none' && (
              <p className="series-note" role="status">
                {next.recurrence === plan.recurrence
                  ? 'Changes apply to the entire series.'
                  : `Stops after ${
                      anyDay
                        ? whichWeek(parseYmd(date), now)
                        : formatLongDate(parseYmd(date))
                    }.`}
              </p>
            )}
          </SlipTop>
          {when ? (
            <ReminderFields when={when} onChange={setWhen} />
          ) : (
            <>
              <EventDates form={form} />
              <EventRepeat form={form} />
              <label>
                <span className="sr-only">Notes</span>
                <textarea
                  maxLength={4000}
                  rows={2}
                  placeholder="Add notes"
                  value={draft.notes}
                  onChange={(e) => change({ notes: e.target.value })}
                />
              </label>
            </>
          )}
          {onDelete && (
            <button
              className="danger"
              type="button"
              onClick={() =>
                event?.forWeek && event.recurrence === 'none'
                  ? remove()
                  : setConfirming(true)
              }
            >
              Delete {noun}
            </button>
          )}
        </form>
      </Sheet>
      {confirming && event && onDelete && (
        <ConfirmDelete
          event={event}
          title={draft.title}
          anyDay={anyDay}
          noun={noun}
          onDelete={remove}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  )
}
