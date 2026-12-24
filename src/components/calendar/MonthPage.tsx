import { useMemo, useRef, useState } from 'react'
import { useHeld } from '../../hooks/useHeld'
import { useNewAddress } from '../../hooks/useNewAddress'
import { useRemindersInDays } from '../../hooks/useRemindersInDays'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { byDay } from '../../lib/byDay'
import { calendarGrid, inMonth, mondayOf } from '../../lib/calendarGrid'
import { addDays, dateFormat, toYmd } from '../../lib/date'
import { nextDays } from '../../lib/nextDays'
import { weekOf, weekPlans } from '../../lib/weekPlans'
import { TurningPage } from '../TurningPage'
import { ChosenDay } from './ChosenDay'
import { MonthKey } from './DayMarks'
import { MonthGrid } from './MonthGrid'
import { NextDays } from './NextDays'
import type { PlanPage } from './pages'
import { TodoLine } from './TodoLine'
import { AddHere, Toolbar } from './Toolbar'
import { useDayInView } from './useDayInView'
import { todoLine, useIntoView } from './useIntoView'
import { usePlanSheet } from './usePlanSheet'
import { WeekLeft } from './WeekLeft'
import './calendar.css'

const monthName = dateFormat({
  month: 'long',
  year: 'numeric',
})

/** The Calendar opens on this: a month, and the day that is chosen in it. */
export function MonthPage({
  tabs,
  date,
  forTodos,
  today,
  events,
  reminders,
  ready,
  loadFailed,
  drafts,
  open,
  onChange,
}: PlanPage) {
  const root = useRef<HTMLDivElement>(null)
  const year = date.getFullYear()
  const month = date.getMonth()
  const chosen = toYmd(date)
  const now = toYmd(today)
  const dated = useRemindersInDays(reminders.all, today)
  const days = useMemo(() => {
    const { start, end } = calendarGrid(year, month)
    return byDay(events, dated, start, end)
  }, [events, dated, year, month])
  const next = useMemo(
    () => nextDays(events, dated, chosen, now),
    [events, dated, chosen, now],
  )
  const { day, bring } = useDayInView(chosen, ready, forTodos)
  const bringTodo = useIntoView(root)
  const [showTodos, setShowTodos] = useState<boolean | undefined>(
    forTodos || undefined,
  )
  useNewAddress(() => {
    if (forTodos) setShowTodos(true)
  })
  const monday = mondayOf(date)
  const todos = weekPlans(events, monday)
  // Where there were none, a partner's first one does not fold the line away.
  const hadNone = useHeld(weekOf(chosen) + ready, () => !todos.length)
  const unfolded = showTodos ?? hadNone
  const choose = (to: Date) => open('calendar', to)
  const pick = (to: Date) => {
    bring(toYmd(to))
    choose(to)
  }
  const pickNext = (step: number) => {
    const to = addDays(date, step)
    bring(toYmd(to), true)
    choose(to)
  }
  const openMonth = (to: Date) => {
    choose(to)
    root.current?.scrollIntoView({ block: 'start' })
  }
  const turn = (step: number) => openMonth(inMonth(date, year, month + step))
  const show = (to: Date, forWeek: boolean, id: string) => {
    if (!forWeek) return pick(to)
    setShowTodos(true)
    bringTodo(todoLine(id))
    if (weekOf(toYmd(to)) !== weekOf(chosen)) choose(to)
  }
  const plans = usePlanSheet({ events, reminders, onChange, show })
  return (
    <div className="cal" ref={root} data-page="month">
      <Toolbar
        date={date}
        onTurn={turn}
        onOpen={(to) => (toYmd(to) === now ? pick(to) : openMonth(to))}
      >
        {tabs}
        <AddHere ready={ready} onAdd={() => plans.write(date)} />
      </Toolbar>
      <TurningPage page={year * 12 + month}>
        <div className="cal-layout">
          <section
            className="panel cal-month"
            aria-label={monthName(date)}
            {...useTurnBySwipe(turn)}
          >
            <MonthGrid
              date={date}
              today={today}
              days={days}
              ready={ready}
              onPick={pick}
              onMove={choose}
            />
            <MonthKey days={days} />
          </section>
          <section
            className="panel cal-detail"
            aria-label="Selected day"
            {...useTurnBySwipe(pickNext)}
          >
            <ChosenDay
              ref={day}
              date={date}
              today={today}
              plans={days.get(chosen) ?? []}
              ready={ready}
              loadFailed={loadFailed}
              drafts={drafts}
              onAdd={plans.add}
              onEdit={plans.edit}
              onOpenReminder={plans.openReminder}
              reminders={reminders}
            />
            {(todos.length > 0 || (ready && weekOf(chosen) >= weekOf(now))) && (
              <WeekLeft
                monday={monday}
                today={today}
                todos={todos}
                shown={unfolded}
                onToggle={() => {
                  setShowTodos(!unfolded)
                  if (!unfolded) bringTodo('.cal-week-left')
                }}
                onEdit={(event) => plans.edit(event, monday)}
              >
                <TodoLine
                  monday={monday}
                  today={today}
                  drafts={drafts}
                  onAdd={(todo) => {
                    setShowTodos(true)
                    plans.add(todo)
                  }}
                />
              </WeekLeft>
            )}
            <NextDays
              after={date}
              days={next}
              onOpen={pick}
              onOpenAll={() => open('agenda', today)}
            />
          </section>
        </div>
      </TurningPage>
      {plans.sheet}
    </div>
  )
}
