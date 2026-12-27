import { repeats } from '../../lib/calendarLabels'
import { LAST_YMD } from '../../lib/date'
import { repeatsByWeek } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import type { EventDraft } from './useEventDraft'

/** How often an event comes, and until when. */
export function EventRepeat({ form }: { form: EventDraft }) {
  const { draft, change, anyDay, plan, original } = form
  return (
    <div className="event-schedule">
      <label>
        Repeat
        <select
          aria-label="Repeat"
          value={plan.recurrence}
          onChange={(e) =>
            change({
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
            max={LAST_YMD}
            value={plan.recurrenceEndDate ?? ''}
            onChange={(e) =>
              change({ recurrenceEndDate: e.target.value || null })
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
              change({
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
  )
}
