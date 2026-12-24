import type { ReactNode } from 'react'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekLabel, whichWeek } from '../../lib/weekPlans'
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
  const left = todos.length - countDone(todos, ticks)
  const over = toYmd(addDays(monday, 6)) < toYmd(today)
  const near = whichWeek(monday, today)
  const named = near !== 'that week'
  const words = left
    ? left + (over ? ' left from ' : ' left for ')
    : todos.length
      ? 'All done for '
      : over
        ? 'Nothing for '
        : 'Nothing yet for '
  return (
    <div className="cal-week-left">
      <div className="cal-left-line">
        <h2>
          <button aria-expanded={shown} onClick={onToggle}>
            <span>
              {words}
              {left > 0 && !over && named && <span>any day </span>}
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
