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
  const over = toYmd(addDays(monday, 6)) < toYmd(today)
  const near = whichWeek(monday, today)
  const named = near !== 'that week'
  // "6 left for any day this week", "1 of 7 done last week". What stands between
  // the number and the week gives way where the line is short.
  const count = todos.length
  const done = countDone(todos, ticks)
  let words = over ? 'Nothing' : 'Nothing yet'
  let link = 'for'
  if (count && done === count) words = 'All done'
  else if (count && over) {
    words = done + ' of ' + count
    link = named ? 'done' : 'done in'
  } else if (count) {
    words = count - done + ' left'
    if (named) link = 'for any day'
  }
  return (
    <div className="cal-week-left">
      <div className="cal-left-line">
        <h2>
          <button aria-expanded={shown} onClick={onToggle}>
            <span>
              {words} <span>{link} </span>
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
