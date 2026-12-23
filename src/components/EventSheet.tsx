import { useRef, useState } from 'react'
import { useSpace } from '../lib/space'
import { newEvent } from '../lib/newEvent'
import { repeats } from '../lib/calendarLabels'
import type { CalendarEvent } from '../types'
import { formatLongDate, parseYmd, toYmd } from '../lib/date'
import {
  endSeries,
  forAnyDay,
  repeatsByWeek,
  weekOf,
  whichWeek,
} from '../lib/weekPlans'
import { Sheet, SheetClose } from './Design'

/** The next full hour today, or a sensible morning start on any other day. */
function suggestedTime(date: string) {
  const now = new Date()
  if (date !== toYmd(now) || now.getHours() >= 23) return '09:00'
  return String(now.getHours() + 1).padStart(2, '0') + ':00'
}

/** What saving would keep, without the answers that no longer apply. */
function finished(draft: CalendarEvent, allDay: boolean): CalendarEvent {
  const plan = {
    ...draft,
    forWeek: !!draft.forWeek,
    title: draft.title.trim(),
    notes: draft.notes.trim(),
    assignedTo: draft.assignedTo ?? null,
    eventTime: allDay ? null : draft.eventTime,
    endTime: allDay ? null : (draft.endTime ?? null),
  }
  return plan.forWeek ? forAnyDay(plan) : plan
}

export function EventSheet({
  date,
  startTime,
  forWeek,
  event,
  onSave,
  onDelete,
  onClose,
}: {
  date: string
  startTime?: string
  /** Start with something to do on any day of that week. */
  forWeek?: boolean
  event?: CalendarEvent
  /** `opened` is what it would have saved before anything was changed. */
  onSave: (event: CalendarEvent, opened: CalendarEvent) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const { me, partners, online } = useSpace()
  const [draft, setDraft] = useState<CalendarEvent>(
    () =>
      event ??
      newEvent({
        eventDate: forWeek ? weekOf(date) : date,
        eventTime: startTime ?? null,
        forWeek,
      }),
  )
  const [allDay, setAllDay] = useState(!draft.eventTime)
  const plan = finished(draft, allDay)
  const next = event ? endSeries(event, plan, date) : plan
  const [original] = useState(next)
  const unsaved = (Object.keys(next) as (keyof CalendarEvent)[]).some(
    (key) => next[key] !== original[key],
  )
  const endsTooEarly =
    !!next.endTime &&
    !!next.eventTime &&
    next.endTime <= next.eventTime.slice(0, 5)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const anyDay = !!draft.forWeek
  const noun = anyDay ? 'to-do' : 'event'
  const title = (event ? 'Edit ' : 'New ') + noun
  const week = (date: string) => whichWeek(parseYmd(date), new Date())
  const form = useRef<HTMLFormElement>(null)
  // The day it had is kept, in case it is put back.
  const [day, setDay] = useState('')
  const setAnyDay = (forWeek: boolean) => {
    const monday = weekOf(draft.eventDate)
    if (forWeek) setDay(draft.eventDate)
    // The slip keeps its height, so the switch stays under the finger.
    form.current!.style.minHeight = form.current!.offsetHeight + 'px'
    setDraft({
      ...draft,
      forWeek,
      eventDate: forWeek
        ? monday
        : ([day, toYmd(new Date())].find((d) => weekOf(d) === monday) ??
          monday),
    })
  }
  const remove = () => {
    onDelete?.()
    onClose()
  }
  // A date being typed is only settled on its Monday once it is finished.
  const typing = useRef(false)
  const setDate = (date: string) =>
    setDraft({
      ...draft,
      eventDate: anyDay && !typing.current ? weekOf(date) : date,
    })
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!next.title) return
    onSave(next, original)
    onClose()
  }
  return (
    <>
      <Sheet title={title} onClose={onClose} unsaved={unsaved}>
        <form
          ref={form}
          className="form-stack event-form"
          data-any-day={anyDay || undefined}
          onSubmit={save}
        >
          <div className="event-header">
            <SheetClose>Cancel</SheetClose>
            <h2>{title}</h2>
            <button
              className="primary"
              aria-label={'Save ' + noun}
              disabled={!next.title || endsTooEarly}
            >
              Save
            </button>
          </div>
          {event && event.recurrence !== 'none' && (
            <p className="series-note" role="status">
              {next.recurrence === plan.recurrence
                ? 'Changes apply to the entire series.'
                : `Stops after ${anyDay ? week(date) : formatLongDate(parseYmd(date))}.`}
            </p>
          )}
          <label className="event-title">
            <span className="sr-only">{anyDay ? 'To-do' : 'Event title'}</span>
            <input
              required
              value={draft.title}
              maxLength={500}
              placeholder={anyDay ? 'What needs doing?' : 'Event title'}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <div className="event-schedule">
            {online && partners.length > 0 && (
              <label>
                For
                <select
                  value={draft.assignedTo ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, assignedTo: e.target.value || null })
                  }
                >
                  <option value="">Together</option>
                  <option value={me.id}>Me</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {/* A birthday or the rent would be lost to a single week. */}
            {(!event || repeatsByWeek.includes(event.recurrence)) && (
              <label className="toggle-row">
                {'Any day ' +
                  (next.recurrence === 'none'
                    ? week(draft.eventDate)
                    : 'of the week')}
                <input
                  type="checkbox"
                  checked={anyDay}
                  onChange={(e) => setAnyDay(e.target.checked)}
                />
              </label>
            )}
            <label>
              {next.recurrence !== 'none'
                ? 'Starts'
                : anyDay
                  ? 'Week of'
                  : 'Date'}
              <input
                type="date"
                required
                value={draft.eventDate}
                onKeyDown={() => (typing.current = true)}
                onBlur={() => {
                  typing.current = false
                  setDate(draft.eventDate)
                }}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            {!anyDay && (
              <label className="toggle-row">
                All day
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => {
                    setAllDay(e.target.checked)
                    if (!e.target.checked && !draft.eventTime)
                      setDraft({
                        ...draft,
                        eventTime: suggestedTime(draft.eventDate),
                      })
                  }}
                />
              </label>
            )}
            {!anyDay && !allDay && (
              <label>
                Time
                <input
                  type="time"
                  required
                  value={draft.eventTime ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, eventTime: e.target.value || null })
                  }
                />
              </label>
            )}
            {online && !anyDay && !allDay && (
              <label>
                Ends
                <input
                  type="time"
                  value={draft.endTime ?? ''}
                  aria-invalid={endsTooEarly || undefined}
                  onChange={(e) =>
                    setDraft({ ...draft, endTime: e.target.value || null })
                  }
                />
              </label>
            )}
          </div>
          {online && (
            <p
              className={endsTooEarly ? 'field-error' : 'series-note'}
              role={endsTooEarly ? 'alert' : undefined}
            >
              {endsTooEarly
                ? 'Choose an end time later the same day.'
                : partners.length
                  ? 'Your partner can see every plan, whoever it’s for.'
                  : 'If you link a partner, they’ll see this too.'}
            </p>
          )}
          <div className="event-schedule">
            <label>
              Repeat
              <select
                aria-label="Repeat"
                value={plan.recurrence}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    recurrence: e.target.value as CalendarEvent['recurrence'],
                    recurrenceEndDate:
                      e.target.value === 'none' ? null : plan.recurrenceEndDate,
                    isAnniversary: plan.isAnniversary,
                  })
                }
              >
                {Object.entries(repeats)
                  .filter(([v]) => !anyDay || repeatsByWeek.includes(v))
                  .map(([v, label]) => (
                    <option value={v} key={v}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
            {plan.recurrence !== 'none' && (
              <label>
                Repeat until
                <input
                  type="date"
                  min={draft.eventDate}
                  value={plan.recurrenceEndDate ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      recurrenceEndDate: e.target.value || null,
                    })
                  }
                />
              </label>
            )}
            {!anyDay && (
              <label className="toggle-row">
                Anniversary
                <input
                  type="checkbox"
                  checked={draft.isAnniversary}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isAnniversary: e.target.checked,
                      // Turning it back off also takes back the yearly repeat.
                      recurrence: e.target.checked
                        ? 'yearly'
                        : original.isAnniversary
                          ? draft.recurrence
                          : original.recurrence,
                      recurrenceEndDate: e.target.checked
                        ? null
                        : draft.recurrenceEndDate,
                    })
                  }
                />
              </label>
            )}
          </div>
          <label>
            <span className="sr-only">Notes</span>
            <textarea
              maxLength={4000}
              rows={2}
              placeholder="Add notes"
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </label>
          {onDelete && (
            <button
              className="danger"
              type="button"
              onClick={() =>
                event?.forWeek && event.recurrence === 'none'
                  ? remove()
                  : setConfirmDelete(true)
              }
            >
              Delete {noun}
            </button>
          )}
        </form>
      </Sheet>
      {confirmDelete && event && onDelete && (
        <Sheet
          title={'Delete ' + noun + '?'}
          onClose={() => setConfirmDelete(false)}
        >
          <h2>Delete {noun}?</h2>
          <p className="empty-line">
            {event.recurrence !== 'none' && !anyDay && 'All occurrences of '}“
            {draft.title}” will be removed from{' '}
            {!anyDay
              ? 'your shared calendar'
              : event.recurrence !== 'none'
                ? 'every week'
                : week(event.eventDate)}
            .
          </p>
          <div className="field-pair">
            <SheetClose className="secondary">Cancel</SheetClose>
            <button className="danger" onClick={remove}>
              Delete
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
