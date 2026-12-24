import type { ReactNode } from 'react'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, stillToDo, weekLabel, whichWeek } from '../../lib/weekPlans'
import { Icon } from '../Design'
import { TodoLines, type WeekOfTodos } from './TodoLines'

/** What there is left to do in a week, in one line that its to-dos unfold from. */
export function WeekLeft({
  shown,
  onToggle,
  beside,
  children,
  ...week
}: WeekOfTodos & {
  shown: boolean
  onToggle: () => void
  /** Shares the line while the to-dos are unfolded. */
  beside?: ReactNode
  /** What goes between the last to-do and the line to write on. */
  children?: ReactNode
}) {
  const { monday, today, todos } = week
  const { ticks } = useSpace()
  const over = toYmd(addDays(monday, 6)) < toYmd(today)
  const left = stillToDo(todos, ticks, over).length
  const undone = countDone(todos, ticks) < todos.length
  const near = whichWeek(monday, today)
  const named = near !== 'that week'
  // "6 left for any day this week", "2 left from last week"
  let words = over ? 'Nothing' : 'Nothing yet'
  if (undone) words = left + ' left'
  else if (todos.length) words = 'All done'
  return (
    <div className="cal-week-left">
      <div className="cal-left-line">
        <h2>
          <button aria-expanded={shown} onClick={onToggle}>
            <span>
              {words}{' '}
              {undone && over ? (
                'from '
              ) : (
                <span>for {undone && named && 'any day '}</span>
              )}
              {named ? near : weekLabel(monday)}
            </span>
            <Icon name="down" size={15} />
          </button>
        </h2>
        {shown && beside}
      </div>
      {shown && <TodoLines {...week}>{children}</TodoLines>}
    </div>
  )
}
