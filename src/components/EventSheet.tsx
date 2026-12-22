import { useState } from 'react'
import { useSpace } from '../lib/space'
import { createId } from '../lib/id'
import { repeats } from '../lib/calendarLabels'
import type { CalendarEvent } from '../types'
import { toYmd } from '../lib/date'
import { Sheet, SheetClose } from './Design'

/** The next full hour today, or a sensible morning start on any other day. */
function suggestedTime(date: string) {
  const now = new Date()
  if (date !== toYmd(now) || now.getHours() >= 23) return '09:00'
  return String(now.getHours() + 1).padStart(2, '0') + ':00'
}

export function EventSheet({
  date,
  startTime,
  event,
  onSave,
  onDelete,
  onClose,
}: {
  date: string
  startTime?: string
  event?: CalendarEvent
  onSave: (event: CalendarEvent) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const { me, partners, online } = useSpace()
  const [draft, setDraft] = useState<CalendarEvent>(
    () =>
      event ?? {
        id: createId(),
        title: '',
        notes: '',
        eventDate: date,
        eventTime: startTime ?? null,
        recurrence: 'none',
        recurrenceEndDate: null,
        isAnniversary: false,
        createdAt: new Date().toISOString(),
      },
  )
  const [allDay, setAllDay] = useState(!draft.eventTime)
  const [original] = useState({ draft, allDay })
  const unsaved =
    allDay !== original.allDay ||
    JSON.stringify(draft) !== JSON.stringify(original.draft)
  const endsTooEarly =
    !allDay &&
    !!draft.endTime &&
    !!draft.eventTime &&
    draft.endTime <= draft.eventTime.slice(0, 5)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim()) return
    onSave({
      ...draft,
      eventTime: allDay ? null : draft.eventTime,
      endTime: allDay ? null : (draft.endTime ?? null),
      title: draft.title.trim(),
      notes: draft.notes.trim(),
    })
    onClose()
  }
  return (
    <>
      <Sheet
        title={event ? 'Edit event' : 'New event'}
        onClose={onClose}
        unsaved={unsaved}
      >
        <form className="form-stack event-form" onSubmit={save}>
          <div className="event-header">
            <SheetClose>Cancel</SheetClose>
            <h2>{event ? 'Edit event' : 'New event'}</h2>
            <button
              className="primary"
              aria-label="Save event"
              disabled={!draft.title.trim() || endsTooEarly}
            >
              Save
            </button>
          </div>
          {event && event.recurrence !== 'none' && (
            <p className="series-note">Changes apply to the entire series.</p>
          )}
          <label className="event-title">
            <span className="sr-only">Event title</span>
            <input
              required
              value={draft.title}
              maxLength={500}
              placeholder="Event title"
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
            <label>
              {draft.recurrence === 'none' ? 'Date' : 'Starts'}
              <input
                type="date"
                required
                value={draft.eventDate}
                onChange={(e) =>
                  setDraft({ ...draft, eventDate: e.target.value })
                }
              />
            </label>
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
            {!allDay && (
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
            {online && !allDay && (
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
                value={draft.recurrence}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    recurrence: e.target.value as CalendarEvent['recurrence'],
                    recurrenceEndDate:
                      e.target.value === 'none'
                        ? null
                        : draft.recurrenceEndDate,
                  })
                }
              >
                {Object.entries(repeats).map(([v, label]) => (
                  <option value={v} key={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {draft.recurrence !== 'none' && (
              <label>
                Repeat until
                <input
                  type="date"
                  min={draft.eventDate}
                  value={draft.recurrenceEndDate ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      recurrenceEndDate: e.target.value || null,
                    })
                  }
                />
              </label>
            )}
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
                      : original.draft.isAnniversary
                        ? draft.recurrence
                        : original.draft.recurrence,
                    recurrenceEndDate: e.target.checked
                      ? null
                      : draft.recurrenceEndDate,
                  })
                }
              />
            </label>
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
              onClick={() => setConfirmDelete(true)}
            >
              Delete event
            </button>
          )}
        </form>
      </Sheet>
      {confirmDelete && onDelete && (
        <Sheet title="Delete event?" onClose={() => setConfirmDelete(false)}>
          <h2>Delete event?</h2>
          <p className="empty-line">
            {event?.recurrence !== 'none'
              ? 'All occurrences of “' +
                draft.title +
                '” will be removed from your shared calendar.'
              : '“' +
                draft.title +
                '” will be removed from your shared calendar.'}
          </p>
          <div className="field-pair">
            <SheetClose className="secondary">Cancel</SheetClose>
            <button
              className="danger"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              Delete
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
