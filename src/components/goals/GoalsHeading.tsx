import { addDays, toYmd } from '../../lib/date'
import { Icon } from '../Design'

/** The day the book is open on, with the way back and on. */
export function GoalsHeading({
  date,
  today,
  select,
}: {
  date: Date
  today: Date
  select: (date: Date) => void
}) {
  const near = [-1, 0, 1].findIndex(
    (n) => toYmd(addDays(today, n)) === toYmd(date),
  )
  const name = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(undefined, options)
  return (
    <div className="goals-heading">
      <div>
        <h1>
          {['Yesterday', 'Today', 'Tomorrow'][near] ??
            name({ weekday: 'long' })}
        </h1>
        <p>
          {name({
            weekday: near < 0 ? undefined : 'long',
            day: 'numeric',
            month: 'long',
            year:
              date.getFullYear() === today.getFullYear()
                ? undefined
                : 'numeric',
          })}
        </p>
      </div>
      <div>
        <button
          aria-label="Previous day"
          onClick={() => select(addDays(date, -1))}
        >
          <Icon name="prev" />
        </button>
        {near !== 1 && <button onClick={() => select(today)}>Today</button>}
        <button aria-label="Next day" onClick={() => select(addDays(date, 1))}>
          <Icon name="next" />
        </button>
      </div>
    </div>
  )
}
