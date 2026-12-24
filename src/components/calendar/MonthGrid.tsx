import { useEffect, useRef, type KeyboardEvent } from 'react'
import { calendarGrid } from '../../lib/calendarGrid'
import type { EventOccurrence } from '../../lib/calendarOccurrences'
import { addDays, formatLongDate, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { DayMarks } from './DayMarks'
import { PenRing } from './PenRing'

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const moves: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

/** A month ruled in pencil, with what is on each of its days. */
export function MonthGrid({
  date,
  today,
  days,
  ready,
  onPick,
  onMove,
}: {
  /** The day that is chosen, in the month that is shown. */
  date: Date
  today: Date
  days: Map<string, EventOccurrence[]>
  ready: boolean
  onPick: (date: Date) => void
  /** Choosing a day with the arrow keys. */
  onMove: (date: Date) => void
}) {
  const { markedDay } = useSpace().prefs
  const month = date.getMonth()
  const grid = calendarGrid(date.getFullYear(), month)
  const chosen = toYmd(date)
  const now = toYmd(today)
  const root = useRef<HTMLDivElement>(null)
  const moved = useRef('')
  const focus = () => {
    const to = `[data-day="${moved.current}"]`
    root.current?.querySelector<HTMLElement>(to)?.focus()
  }
  // A day of another month may only be there once the page has turned.
  useEffect(() => {
    if (moved.current !== chosen) return
    focus()
    moved.current = ''
  }, [chosen])
  const move = (e: KeyboardEvent, from: Date) => {
    if (!(e.key in moves)) return
    e.preventDefault()
    const to = addDays(from, moves[e.key])
    moved.current = toYmd(to)
    onMove(to)
    focus()
  }
  return (
    <div className="cal-grid" ref={root}>
      {grid.days.slice(0, 7).map((day) => (
        <span className="cal-weekday" key={day.getDay()}>
          {weekday.format(day)}
        </span>
      ))}
      {grid.days.map((day) => {
        const key = toYmd(day)
        const plans = days.get(key) ?? []
        const names = plans.map(({ event }) => event.title)
        const count = names.length + (names.length === 1 ? ' event' : ' events')
        return (
          <button
            key={key}
            className="cal-day"
            data-day={key}
            data-bookmarked={markedDay === key || undefined}
            data-outside={day.getMonth() !== month || undefined}
            data-past={key < now || undefined}
            onClick={() => onPick(day)}
            onKeyDown={(e) => move(e, day)}
            aria-label={formatLongDate(day) + (ready ? ', ' + count : '')}
            aria-current={key === now ? 'date' : undefined}
            tabIndex={key === chosen ? 0 : -1}
            aria-pressed={key === chosen}
            title={names.join('\n') || undefined}
          >
            {key === chosen && <PenRing />}
            <span className="cal-num">{day.getDate()}</span>
            <DayMarks plans={plans} />
          </button>
        )
      })}
      {/* A pencil line from one week to the next, which runs past its end. */}
      {Array.from({ length: grid.days.length / 7 - 1 }, (_, i) => (
        <i className="cal-ruled" style={{ gridRow: i + 3 }} key={i} />
      ))}
    </div>
  )
}
