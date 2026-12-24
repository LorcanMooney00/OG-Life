import { useMemo, useRef } from 'react'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { byDay } from '../../lib/byDay'
import { calendarGrid, inMonth } from '../../lib/calendarGrid'
import { toYmd } from '../../lib/date'
import { weekPlans } from '../../lib/weekPlans'
import { TurningPage } from '../TurningPage'
import { ChosenDay } from './ChosenDay'
import { MonthKey } from './DayMarks'
import { MonthGrid } from './MonthGrid'
import { NextDays } from './NextDays'
import type { PlanPage } from './pages'
import { AddEvent, Loading, Toolbar } from './Toolbar'
import { usePlanSheet } from './usePlanSheet'
import { WeekLeft } from './WeekLeft'
import './calendar.css'

const monthName = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})

/** Calendar: a month, and the day that is chosen in it. */
export function CalendarBook({
  date,
  today,
  events,
  ready,
  loadFailed,
  open,
  onChange,
}: PlanPage) {
  const root = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLElement>(null)
  const year = date.getFullYear()
  const month = date.getMonth()
  const chosen = toYmd(date)
  const days = useMemo(() => {
    const { start, end } = calendarGrid(year, month)
    return byDay(events, start, end)
  }, [events, year, month])
  const next = [...days.values()].filter(([{ ymd }]) => ymd > chosen)
  const plans = usePlanSheet({
    events,
    onChange,
    show: (day, forWeek) => open(forWeek ? 'week' : 'calendar', day),
  })
  const choose = (day: Date) => open('calendar', day)
  const turn = (step: number) => {
    choose(inMonth(date, year, month + step))
    root.current?.scrollIntoView({ block: 'start' })
  }
  // Keep the first event clear of the hold control without hiding the month.
  const pick = (day: Date) => {
    choose(day)
    requestAnimationFrame(() => {
      const first = details.current?.querySelector('.cal-event, .cal-status')
      if (first && matchMedia('(max-width: 870px)').matches)
        first.scrollIntoView({
          block: 'nearest',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        })
    })
  }
  return (
    <div className="cal" ref={root} data-book="calendar">
      <Toolbar date={date} turns="month" onTurn={turn} onOpen={choose}>
        <AddEvent ready={ready} corner onAdd={() => plans.write(date)} />
      </Toolbar>
      <TurningPage page={year * 12 + month}>
        <div className="cal-layout">
          <section
            className="panel cal-month"
            aria-label={monthName.format(date)}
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
            ref={details}
            className="panel cal-detail"
            aria-label="Selected day"
          >
            {ready ? (
              <>
                <ChosenDay
                  date={date}
                  today={today}
                  plans={days.get(chosen) ?? []}
                  onAdd={plans.add}
                  onEdit={(event) => plans.edit(event, date)}
                />
                <WeekLeft
                  plans={weekPlans(events, date)}
                  date={date}
                  today={today}
                  onOpen={(day) => open('week', day)}
                />
                <NextDays
                  days={next.slice(0, 3)}
                  onOpen={choose}
                  onOpenAll={() => open('upcoming', today)}
                />
              </>
            ) : (
              <Loading failed={loadFailed} />
            )}
          </section>
        </div>
      </TurningPage>
      {plans.sheet}
    </div>
  )
}
