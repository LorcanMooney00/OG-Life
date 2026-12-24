import { mondayOf } from '../../lib/calendarGrid'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekLabel, whichWeek } from '../../lib/weekPlans'
import { Icon } from '../Design'

/** What there is left to do in a week, in one line that opens it. */
export function WeekLeft({
  plans,
  date,
  today,
  onOpen,
}: {
  plans: EventOccurrence[]
  date: Date
  today: Date
  onOpen: (date: Date) => void
}) {
  const { ticks } = useSpace()
  if (!plans.length) return null
  const left = plans.length - countDone(plans, ticks)
  const over = toYmd(addDays(mondayOf(date), 6)) < toYmd(today)
  const near = whichWeek(date, today)
  const named = near !== 'that week'
  return (
    <button className="cal-week-left" onClick={() => onOpen(date)}>
      {!left ? 'All done for ' : left + (over ? ' left from ' : ' left for ')}
      {left > 0 && !over && named && 'any day '}
      {named ? near : weekLabel(date)}
      <Icon name="next" size={15} />
    </button>
  )
}
