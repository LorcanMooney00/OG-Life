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

const month = new Intl.DateTimeFormat(undefined, { month: 'short' })

type PlansIn = (monday: Date) => EventOccurrence[]

const isOver = (date: Date, today: Date) =>
  toYmd(addDays(mondayOf(date), 6)) < toYmd(today)

/** Six weeks in a row, each with a stroke for everything there is to do. */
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
      {weeksAround(date, today).map((monday) => {
        const key = toYmd(monday)
        const plans = plansIn(monday)
        const total = plans.length
        const done = countDone(plans, ticks)
        // Four strokes stand for more, and are only all inked once all is done.
        const inked = done < total ? Math.min(done, 3) : done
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
            <small>{month.format(monday)}</small>
            <span>{monday.getDate()}</span>
            <span className="ink-marks">
              {Array.from({ length: Math.min(total, 4) }, (_, i) => (
                <i key={i} data-done={i < inked || undefined} />
              ))}
            </span>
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
          <small>{weekDates(date)}</small>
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
      {(canAdd || plans.length > 0) && <h2 className="cal-days">The days</h2>}
    </div>
  )
}

type WeekProps = {
  plans: EventOccurrence[]
  date: Date
  today: Date
  onOpen: (date: Date) => void
}

/** The same list again under one of its days. */
export function AnyDay({
  plans,
  date,
  today,
  onOpen,
  onEdit,
}: WeekProps & { onEdit: (event: CalendarEvent) => void }) {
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

/** One line of it, for a day in the month. */
export function WeekLeft({ plans, date, today, onOpen }: WeekProps) {
  const { ticks } = useSpace()
  if (!plans.length) return null
  const left = plans.length - countDone(plans, ticks)
  return (
    <button className="cal-week-left" onClick={() => onOpen(date)}>
      {!left
        ? 'All done for '
        : isOver(date, today)
          ? left + ' left from '
          : left + ' left for any day '}
      {whichWeek(date, today)}
      <Icon name="next" size={15} />
    </button>
  )
}
