import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { specialFirst } from '../../lib/everyWeek'
import { Icon } from '../Design'

const shortDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
})

/** The next few days with something on them, under the one that is open. */
export function NextDays({
  days,
  onOpen,
  onOpenAll,
}: {
  days: EventOccurrence[][]
  onOpen: (date: Date) => void
  onOpenAll: () => void
}) {
  if (!days.length) return null
  return (
    <div className="cal-later">
      <h3>
        <button onClick={onOpenAll}>
          Upcoming <Icon name="next" size={15} />
        </button>
      </h3>
      {days.map((plans) => {
        const [first, ...others] = specialFirst(plans)
        return (
          <button key={first.ymd} onClick={() => onOpen(first.date)}>
            <span className="cal-next-day">{shortDay.format(first.date)}</span>{' '}
            <span className="cal-next-name">
              <b>{first.event.title}</b>{' '}
              {others.length > 0 && <small>+{others.length} more</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
