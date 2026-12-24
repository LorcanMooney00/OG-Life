import type { ReactNode } from 'react'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekLabel, whichWeek } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { Icon } from '../Design'
import { EventRow } from './EventRow'

/** What there is left to do in a week, in one line that its to-dos unfold from. */
export function WeekLeft({
  monday,
  today,
  todos,
  shown,
  onToggle,
  onEdit,
  children,
}: {
  monday: Date
  today: Date
  todos: EventOccurrence[]
  shown: boolean
  onToggle: () => void
  onEdit: (event: CalendarEvent) => void
  /** The line for more of them, which stands by itself while there are none. */
  children?: ReactNode
}) {
  const { ticks } = useSpace()
  const over = toYmd(addDays(monday, 6)) < toYmd(today)
  const near = whichWeek(monday, today)
  const named = near !== 'that week'
  // "6 left for any day this week", "1 of 7 done last week"
  const count = todos.length
  const done = countDone(todos, ticks)
  let words = 'All done for'
  if (done < count)
    words = over
      ? `${done} of ${count} done${named ? '' : ' in'}`
      : `${count - done} left for${named ? ' any day' : ''}`
  return (
    <div className="cal-week-left">
      {count > 0 && (
        <h2 className="cal-left-line">
          <button aria-expanded={shown} onClick={onToggle}>
            <span>
              {words} {named ? near : weekLabel(monday)}
            </span>
            <Icon name="down" size={15} />
          </button>
        </h2>
      )}
      {shown && count > 0 && (
        <div className="cal-todos">
          {todos.map(({ event, ymd }) => (
            <EventRow
              key={ymd + event.id}
              event={event}
              ymd={ymd}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
      {(shown || !count) && children}
    </div>
  )
}
