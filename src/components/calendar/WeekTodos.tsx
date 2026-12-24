import { useState } from 'react'
import { mondayOf } from '../../lib/calendarGrid'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekDates, weekName } from '../../lib/weekPlans'
import type { CalendarEvent } from '../../types'
import { Leftovers } from '../Leftovers'
import { Count, Tally } from '../Tally'
import type { Drafts } from '../WritingLine'
import { TodoLines, type WeekOfTodos } from './TodoLines'

/** What there is to do on any day of a week, and how much of it is done. */
export function WeekTodos({
  leftovers,
  onMoveLeftovers,
  onOpen,
  onAsk,
  ...week
}: WeekOfTodos & {
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  /** Opens the week that a day is in. */
  onOpen: (date: Date) => void
  /** Opens a form for something to do this week. */
  onAsk: () => void
}) {
  const { monday, today, todos, ready } = week
  const { ticks } = useSpace()
  const drafts = useState<Drafts>({})
  const name = weekName(monday, today)
  const done = countDone(todos, ticks)
  const over = toYmd(monday) < toYmd(mondayOf(today))
  return (
    <div className="cal-week">
      <div className="chapter" key={toYmd(monday)}>
        <h2 className="cal-range">
          {name[0].toUpperCase() + name.slice(1)}{' '}
          <small>{weekDates(monday, 'short')}</small>
        </h2>
        {todos.length > 0 && (
          <>
            <Tally done={done} total={todos.length} label="To-dos done" />
            <Count done={done} total={todos.length} />
          </>
        )}
      </div>
      <TodoLines {...week} kept={drafts} corner>
        {name === 'this week' && (
          <Leftovers
            count={leftovers.length}
            onShow={() => onOpen(addDays(monday, -7))}
            onMove={onMoveLeftovers}
          />
        )}
      </TodoLines>
      {/* A week that is over takes nothing more, so the corner adds to this one. */}
      {ready && over && <button hidden data-add-here="" onClick={onAsk} />}
    </div>
  )
}
