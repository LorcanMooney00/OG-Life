import { thingOn, type Dated } from '../../lib/byDay'
import { addDays, toYmd } from '../../lib/date'
import { weekDates, weekLabel } from '../../lib/weekPlans'
import { DayRow, type RowActions } from './DayRow'

/** What can be done on any day of one week, in a list of days. */
export function WeekGroup({
  monday,
  today,
  plans,
  onOpenWeek,
  ...actions
}: RowActions & {
  monday: Date
  today: Date
  plans: Dated[]
  onOpenWeek: (monday: Date) => void
}) {
  return (
    <section
      className="cal-group"
      data-day={toYmd(monday)}
      data-past={toYmd(addDays(monday, 6)) < toYmd(today) || undefined}
    >
      <button
        className="cal-date"
        aria-label={'Show ' + weekLabel(monday)}
        onClick={() => onOpenWeek(monday)}
      >
        <span className="cal-stamp">
          <small>Any day,</small> {weekDates(monday)}
        </span>
      </button>
      <div className="cal-todos">
        {plans.map((plan) => (
          <DayRow key={thingOn(plan).id} on={plan} often {...actions} />
        ))}
      </div>
    </section>
  )
}
