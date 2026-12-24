import { useNow } from '../../hooks/useNow'
import type { When } from '../../lib/reminders'
import { useSpace } from '../../lib/space'

/** The day and the time of a reminder, and what happens then. */
export function ReminderFields({
  when,
  done,
  onChange,
}: {
  when: When
  /** It has been ticked, and still has the time that it was ticked with. */
  done?: boolean
  onChange: (when: When) => void
}) {
  const { partners } = useSpace()
  const now = useNow()
  const isOver = new Date(when.ymd + 'T' + when.time) <= now
  const who = ['You get', 'You both get'][partners.length] ?? 'You all get'
  return (
    <>
      <div className="event-schedule">
        <label>
          Date
          <input
            type="date"
            required
            value={when.ymd}
            onChange={(e) => onChange({ ...when, ymd: e.target.value })}
          />
        </label>
        <label>
          Time
          <input
            type="time"
            required
            value={when.time}
            onChange={(e) => onChange({ ...when, time: e.target.value })}
          />
        </label>
      </div>
      <p className="series-note" role="status">
        {isOver
          ? 'That time has passed, so there’s no alert.'
          : done
            ? 'It’s ticked off, so there’s no alert.'
            : who + ' an alert then, if your alerts are on.'}
      </p>
    </>
  )
}
