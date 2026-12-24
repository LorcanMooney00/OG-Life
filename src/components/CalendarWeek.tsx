import { weekRepeats } from '../lib/calendarLabels'
import type { EventOccurrence } from '../lib/calendarOccurrences'
import { mondayOf } from '../lib/calendarGrid'
import { addDays, toYmd } from '../lib/date'
import { newEvent } from '../lib/newEvent'
import { useSpace } from '../lib/space'
import {
  countDone,
  weekDates,
  weekLabel,
  weekName,
  weeksAround,
  whichWeek,
} from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import { EventRow } from './CalendarSchedule'
import { Icon } from './Design'
import { Leftovers } from './Leftovers'
import { Count, Tally } from './Tally'
import { WritingLine, type Kept } from './WritingLine'

export { WeekLeft } from './WeekLeft'

const month = new Intl.DateTimeFormat(undefined, { month: 'short' })

type PlansIn = (monday: Date) => EventOccurrence[]

const isOver = (date: Date, today: Date) =>
  toYmd(addDays(mondayOf(date), 6)) < toYmd(today)

/** Six weeks in a row, by their Mondays. */
function WeeksStrip({
  date,
  today,
  plansIn,
  onOpen,
}: {
  date: Date
  today: Date
  plansIn: PlansIn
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

function Todos({
  plans,
  onEdit,
}: {
  plans: EventOccurrence[]
  onEdit: (event: CalendarEvent) => void
}) {
  return (
    <div className="cal-todos">
      {plans.map(({ event, ymd }) => (
        <EventRow
          key={ymd + event.id}
          event={event}
          ymd={ymd}
          onEdit={onEdit}
        />
      ))}
    </div>
  )
}

/** The top of the Week page: what there is to do on any day of it. */
export function WeekList({
  date,
  today,
  ready,
  plansIn,
  leftovers,
  onMoveLeftovers,
  drafts,
  onOpen,
  onEdit,
  onAdd,
}: {
  date: Date
  today: Date
  ready: boolean
  plansIn: PlansIn
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  drafts: Kept
  /** Opens the week that a day is in. */
  onOpen: (date: Date) => void
  onEdit: (event: CalendarEvent) => void
  onAdd: (event: CalendarEvent) => void
}) {
  const { ticks } = useSpace()
  const monday = mondayOf(date)
  const page = toYmd(monday)
  const name = weekName(date, today)
  const plans = plansIn(monday)
  const done = countDone(plans, ticks)
  const canAdd = ready && !isOver(date, today)
  return (
    <div className="cal-week">
      <WeeksStrip date={date} today={today} plansIn={plansIn} onOpen={onOpen} />
      <div className="chapter" key={page}>
        <h2 className="cal-range">
          {name[0].toUpperCase() + name.slice(1)}{' '}
          <small>{weekDates(date, 'short')}</small>
        </h2>
        {plans.length > 0 && (
          <>
            <Tally done={done} total={plans.length} label="To-dos done" />
            <Count done={done} total={plans.length} />
          </>
        )}
      </div>
      {plans.length > 0 && <Todos plans={plans} onEdit={onEdit} />}
      {name === 'this week' && (
        <Leftovers
          count={leftovers.length}
          onShow={() => onOpen(addDays(monday, -7))}
          onMove={onMoveLeftovers}
        />
      )}
      {/* Only hidden, so that half-written words are there on the way back. */}
      <div hidden={!canAdd}>
        <WritingLine
          page={'week ' + page}
          kept={drafts}
          noun="to-do"
          placeholder={'Add something for ' + name}
          choices={weekRepeats}
          onWrite={(title, recurrence) =>
            onAdd(
              newEvent({ title, eventDate: page, forWeek: true, recurrence }),
            )
          }
        />
      </div>
      <h2 className="sr-only">The days</h2>
    </div>
  )
}

/** The same list again under one of its days. */
export function AnyDay({
  plans,
  date,
  today,
  onOpen,
  onEdit,
}: {
  plans: EventOccurrence[]
  date: Date
  today: Date
  onOpen: (date: Date) => void
  onEdit: (event: CalendarEvent) => void
}) {
  const { ticks } = useSpace()
  if (!plans.length) return null
  return (
    <section className="cal-any-day">
      <div className="chapter">
        <h3>
          <button onClick={() => onOpen(date)}>
            Any day {whichWeek(date, today)}
            <Icon name="next" size={15} />
          </button>
        </h3>
        <Count
          key={plans[0].ymd}
          done={countDone(plans, ticks)}
          total={plans.length}
        />
      </div>
      <Todos plans={plans} onEdit={onEdit} />
    </section>
  )
}
