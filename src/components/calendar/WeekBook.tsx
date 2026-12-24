import { useMemo, useRef } from 'react'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { byDay } from '../../lib/byDay'
import { mondayOf } from '../../lib/calendarGrid'
import { addDays, parseYmd, toYmd } from '../../lib/date'
import { weekPlans } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { TurningPage } from '../TurningPage'
import type { PlanPage } from './pages'
import { AddEvent, Loading, Toolbar } from './Toolbar'
import { usePlanSheet } from './usePlanSheet'
import { WeekDays } from './WeekDays'
import { WeeksStrip } from './WeeksStrip'
import { WeekTodos } from './WeekTodos'
import './calendar.css'

/** This week: what there is to do on any day of it, and then its days. */
export function WeekBook({
  date,
  today,
  events,
  ready,
  loadFailed,
  leftovers,
  onMoveLeftovers,
  open,
  onChange,
}: PlanPage & {
  /** To-dos that last week ended without. See `Leftovers`. */
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const week = toYmd(mondayOf(date))
  const monday = parseYmd(week)
  const days = useMemo(() => {
    const from = parseYmd(week)
    return byDay(events, from, addDays(from, 6))
  }, [events, week])
  const plansIn = (monday: Date) => weekPlans(events, monday)
  const openWeek = (day: Date) => {
    if (toYmd(mondayOf(day)) === week) return
    open('week', day)
    root.current?.scrollIntoView({ block: 'start' })
  }
  const turn = (step: number) => openWeek(addDays(monday, 7 * step))
  const plans = usePlanSheet({ events, onChange, show: openWeek })
  // A new event starts on today, or on the Monday of any other week.
  const now = toYmd(mondayOf(today)) === week ? today : monday
  return (
    <div className="cal" ref={root} data-book="week">
      <Toolbar date={date} turns="week" onTurn={turn} onOpen={openWeek}>
        <AddEvent ready={ready} onAdd={() => plans.write(now)} />
      </Toolbar>
      <TurningPage page={Date.parse(week) / 604_800_000}>
        <section className="panel cal-list" {...useTurnBySwipe(turn)}>
          <WeeksStrip
            date={monday}
            today={today}
            plansIn={plansIn}
            onOpen={openWeek}
          />
          <WeekTodos
            monday={monday}
            today={today}
            todos={plansIn(monday)}
            ready={ready}
            leftovers={leftovers}
            onMoveLeftovers={onMoveLeftovers}
            onOpen={openWeek}
            onEdit={(event) => plans.edit(event, monday)}
            onAdd={plans.add}
          />
          {ready ? (
            <WeekDays
              key={week}
              monday={monday}
              today={today}
              days={days}
              onOpen={(day) => open('calendar', day)}
              onAdd={plans.write}
              onEdit={plans.edit}
            />
          ) : (
            <Loading failed={loadFailed} />
          )}
        </section>
      </TurningPage>
      {plans.sheet}
    </div>
  )
}
