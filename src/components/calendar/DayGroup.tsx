import { thingOn, type Dated } from '../../lib/byDay'
import {
  dateFormat,
  farDateFormat,
  formatLongDate,
  toYmd,
} from '../../lib/date'
import { everyWeek } from '../../lib/everyWeek'
import { Icon } from '../Design'
import { DayRow, type RowActions } from './DayRow'
import { PenRing } from './PenRing'

const weekday = dateFormat({ weekday: 'short' })
const month = farDateFormat({ month: 'long' })

/** One day in a list: its date, which opens it, and what is on it. */
export function DayGroup({
  date,
  today,
  plans = [],
  named,
  often,
  onOpen,
  onAdd,
  ...actions
}: RowActions & {
  date: Date
  today: Date
  plans?: Dated[]
  /** With its month, for a day that is not among the others of it. */
  named?: boolean
  /** The plans that say how often they come. */
  often?: (plan: Dated) => boolean
  onOpen: (date: Date) => void
  onAdd: (date: Date) => void
}) {
  const ymd = toYmd(date)
  const now = toYmd(today)
  return (
    <section
      className="cal-group"
      data-day={ymd}
      data-past={ymd < now || undefined}
      data-empty={!plans.length || undefined}
    >
      <button
        className="cal-date"
        aria-current={ymd === now ? 'date' : undefined}
        aria-label={'Show ' + formatLongDate(date)}
        onClick={() => onOpen(date)}
      >
        <span className="cal-stamp">
          {ymd === now && <PenRing />}
          <small>{weekday(date)}</small>
          {date.getDate()}
        </span>
        {ymd === now ? (
          <span>Today</span>
        ) : (
          named && <span>{month(date, today)}</span>
        )}
      </button>
      {plans.length ? (
        <div>
          {plans.map((plan) => (
            <DayRow
              key={thingOn(plan).id}
              on={plan}
              pencil={everyWeek(plan)}
              often={often?.(plan)}
              {...actions}
            />
          ))}
        </div>
      ) : (
        <p className="sr-only">No events</p>
      )}
      <button
        className="cal-group-add"
        onClick={() => onAdd(date)}
        aria-label={'Add something on ' + formatLongDate(date)}
      >
        <Icon name="plus" size={18} />
      </button>
    </section>
  )
}

/** What has been and gone waits behind one line until it is asked for. */
export function Earlier({
  days,
  shown,
  onToggle,
}: {
  days: number
  shown: boolean
  onToggle: () => void
}) {
  return (
    <button className="cal-earlier" aria-expanded={shown} onClick={onToggle}>
      {shown ? 'Hide' : 'Show'} {days} earlier {days === 1 ? 'day' : 'days'}
    </button>
  )
}
