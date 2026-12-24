import { useRef, useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { parseYmd, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { repeatsByWeek, weekOf, whichWeek } from '../../lib/weekPlans'
import { keepHeight } from './keepHeight'
import type { EventDraft } from './useEventDraft'

/** The next full hour today, or a sensible morning start on any other day. */
function suggestedTime(date: string) {
  const now = new Date()
  if (date !== toYmd(now) || now.getHours() >= 23) return '09:00'
  return String(now.getHours() + 1).padStart(2, '0') + ':00'
}

/** Who an event is for, and when it is. */
export function EventDates({ form }: { form: EventDraft }) {
  const { event, draft, change, allDay, setAllDay, anyDay, next } = form
  const { me, partners, online } = useSpace()
  const now = useNow()
  // The day it had is kept, in case it is put back.
  const [day, setDay] = useState('')
  const setAnyDay = (forWeek: boolean) => {
    const monday = weekOf(draft.eventDate)
    if (forWeek) setDay(draft.eventDate)
    change({
      forWeek,
      eventDate: forWeek
        ? monday
        : ([day, toYmd(now)].find((d) => weekOf(d) === monday) ?? monday),
    })
  }
  // A date being typed is only settled on its Monday once it is finished.
  const typing = useRef(false)
  const setDate = (date: string) =>
    change({ eventDate: anyDay && !typing.current ? weekOf(date) : date })
  return (
    <>
      <div className="event-schedule">
        {online && partners.length > 0 && (
          <label>
            For
            <select
              value={draft.assignedTo ?? ''}
              onChange={(e) => change({ assignedTo: e.target.value || null })}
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
                ? whichWeek(parseYmd(draft.eventDate), now)
                : 'of the week')}
            <input
              type="checkbox"
              checked={anyDay}
              onChange={(e) => {
                keepHeight(e.target)
                setAnyDay(e.target.checked)
              }}
            />
          </label>
        )}
        <label>
          {next.recurrence !== 'none' ? 'Starts' : anyDay ? 'Week of' : 'Date'}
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
                  change({ eventTime: suggestedTime(draft.eventDate) })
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
              onChange={(e) => change({ eventTime: e.target.value || null })}
            />
          </label>
        )}
        {online && !anyDay && !allDay && (
          <label>
            Ends
            <input
              type="time"
              value={draft.endTime ?? ''}
              aria-invalid={form.endsTooEarly || undefined}
              onChange={(e) => change({ endTime: e.target.value || null })}
            />
          </label>
        )}
      </div>
      {online && (
        <p
          className={form.endsTooEarly ? 'field-error' : 'series-note'}
          role={form.endsTooEarly ? 'alert' : undefined}
        >
          {form.endsTooEarly
            ? 'Choose an end time later the same day.'
            : partners.length
              ? 'Your partner can see every plan, whoever it’s for.'
              : 'If you link a partner, they’ll see this too.'}
        </p>
      )}
    </>
  )
}
