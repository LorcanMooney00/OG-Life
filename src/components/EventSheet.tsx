import { useState } from 'react'
import { useSpace } from '../lib/space'
import { createId } from '../lib/id'
import { repeats } from '../lib/calendarLabels'
import type { CalendarEvent } from '../types'
import { Sheet } from './Design'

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
      <Sheet title={event ? 'Edit event' : 'New event'} onClose={onClose}>
        <form className="form-stack event-form" onSubmit={save}>
          <div className="event-header">
            <button type="button" className="text-action" onClick={onClose}>
              Cancel
            </button>
            <h2>{event ? 'Edit event' : 'New event'}</h2>
            <button
              className="primary"
              aria-label="Save event"
              disabled={
                !draft.title.trim() ||
                Boolean(
                  !allDay &&
                  draft.endTime &&
                  draft.eventTime &&
                  draft.endTime <= draft.eventTime.slice(0, 5),
                )
              }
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
                onChange={(e) => setAllDay(e.target.checked)}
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
                  onChange={(e) =>
                    setDraft({ ...draft, endTime: e.target.value || null })
                  }
                />
              </label>
            )}
          </div>
          {online && (
            <p className="series-note">
              {!allDay &&
              draft.endTime &&
              draft.eventTime &&
              draft.endTime <= draft.eventTime.slice(0, 5)
                ? 'Choose an end time later the same day.'
                : 'All plans are visible to linked partners.'}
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
                    recurrence: e.target.checked ? 'yearly' : draft.recurrence,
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
            <button
              className="secondary"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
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
