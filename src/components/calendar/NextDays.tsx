import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { specialFirst } from '../../lib/everyWeek'
import { Icon } from '../Design'

const shortDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
})
const inAnotherMonth = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** The next few days with something on them, under the one that is open. */
export function NextDays({
  after,
  days,
  onOpen,
  onOpenAll,
}: {
  /** The day that is open. */
  after: Date
  days: EventOccurrence[][]
  onOpen: (date: Date) => void
  onOpenAll: () => void
}) {
  if (!days.length) return null
  const far = days.some(([{ date }]) => date.getMonth() !== after.getMonth())
  return (
    <div className="cal-later" data-far={far || undefined}>
      <h3>
        <button onClick={onOpenAll}>
          Upcoming <Icon name="next" size={15} />
        </button>
      </h3>
      {days.map((plans) => {
        const [{ date, ymd, event }, ...others] = specialFirst(plans)
        const same = date.getMonth() === after.getMonth()
        return (
          <button key={ymd} onClick={() => onOpen(date)}>
            <span className="cal-next-day">
              {(same ? shortDay : inAnotherMonth).format(date)}
            </span>{' '}
            <span className="cal-next-name">
              <b>{event.title}</b>{' '}
              {others.length > 0 && <small>+{others.length} more</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
