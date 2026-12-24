import { mondayOf } from '../../lib/calendarGrid'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekLabel, weeksAround } from '../../lib/weekPlans'

const month = new Intl.DateTimeFormat(undefined, { month: 'short' })

/** Six weeks in a row, by their Mondays. */
export function WeeksStrip({
  date,
  today,
  plansIn,
  onOpen,
}: {
  date: Date
  today: Date
  plansIn: (monday: Date) => EventOccurrence[]
  onOpen: (monday: Date) => void
}) {
  const { ticks } = useSpace()
  const open = toYmd(mondayOf(date))
  const current = toYmd(mondayOf(today))
  return (
    <div className="page-strip cal-weeks">
      {weeksAround(date, today).map((monday, i, weeks) => {
        const key = toYmd(monday)
        const plans = plansIn(monday)
        const total = plans.length
        const done = countDone(plans, ticks)
        const newMonth = monday.getMonth() !== weeks[i - 1]?.getMonth()
        return (
          <button
            key={key}
            aria-current={key === current ? 'date' : undefined}
            aria-pressed={key === open}
            data-past={key < current || undefined}
            aria-label={
              'Open ' +
              weekLabel(monday) +
              (total
                ? `, ${total} to-do${total === 1 ? '' : 's'}, ${done} done`
                : '')
            }
            onClick={() => onOpen(monday)}
          >
            {newMonth && <small>{month.format(monday)}</small>}
            <span>{monday.getDate()}</span>
          </button>
        )
      })}
    </div>
  )
}
