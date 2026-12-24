import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { byDay } from '../../lib/byDay'
import { mondayOf } from '../../lib/calendarGrid'
import { addDays, parseYmd, toYmd } from '../../lib/date'
import { weekOf, weekPlans } from '../../lib/weekPlans'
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
  /** Where on the page to find what was just written or moved. */
  const fresh = useRef('')
  const [showEarlier, setShowEarlier] = useState(false)
  const now = toYmd(today)
  const week = toYmd(mondayOf(date))
  const monday = parseYmd(week)
  const days = useMemo(() => {
    const from = parseYmd(week)
    return byDay(events, from, addDays(from, 6))
  }, [events, week])
  const plansIn = (monday: Date) => weekPlans(events, monday)
  const openWeek = (day: Date) => {
    fresh.current = ''
    open('week', day)
    if (weekOf(toYmd(day)) !== week)
      root.current?.scrollIntoView({ block: 'start' })
  }
  const turn = (step: number) => openWeek(addDays(monday, 7 * step))
  const show = (day: Date, forWeek: boolean, id: string) => {
    const ymd = toYmd(day)
    if (weekOf(ymd) !== week) openWeek(day)
    else if (!forWeek && ymd < now) setShowEarlier(true)
    const list = forWeek ? '.cal-todos' : `[data-day="${ymd}"]`
    fresh.current = `${list} [data-plan="${id}"]`
  }
  // It may first have to wait for its week to open.
  useLayoutEffect(() => {
    const plan = fresh.current && root.current!.querySelector(fresh.current)
    if (!plan) return
    fresh.current = ''
    plan.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  })
  const plans = usePlanSheet({ events, onChange, show })
  return (
    <div className="cal" ref={root} data-book="week">
      <Toolbar
        // Another month opens on the week it begins in.
        date={new Date(date.getFullYear(), date.getMonth(), 1)}
        turns="week"
        onTurn={turn}
        onOpen={openWeek}
      >
        {/* It starts on today, or on the Monday of any other week. */}
        <AddEvent
          ready={ready}
          onAdd={() => plans.write(week === weekOf(now) ? today : monday)}
        />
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
            onAsk={() => plans.write(today, true)}
          />
          {ready ? (
            <WeekDays
              monday={monday}
              today={today}
              days={days}
              showEarlier={showEarlier}
              onToggleEarlier={() => setShowEarlier(!showEarlier)}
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
