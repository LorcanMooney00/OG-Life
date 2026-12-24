import { useState } from 'react'
import { addDays, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { countDone, weekLabel, whichWeek } from '../../lib/weekPlans'
import { Icon } from '../Design'
import type { Drafts } from '../WritingLine'
import { TodoLines, type WeekOfTodos } from './TodoLines'

/** What there is left to do in a week, in one line that its to-dos unfold from. */
export function WeekLeft({
  shown,
  onToggle,
  ...week
}: WeekOfTodos & {
  shown: boolean
  onToggle: () => void
}) {
  const { monday, today, todos } = week
  const { ticks } = useSpace()
  const drafts = useState<Drafts>({})
  if (!todos.length) return null
  const left = todos.length - countDone(todos, ticks)
  const over = toYmd(addDays(monday, 6)) < toYmd(today)
  const near = whichWeek(monday, today)
  const named = near !== 'that week'
  return (
    <div className="cal-week-left">
      <button aria-expanded={shown} onClick={onToggle}>
        {!left ? 'All done for ' : left + (over ? ' left from ' : ' left for ')}
        {left > 0 && !over && named && 'any day '}
        {named ? near : weekLabel(monday)}
        <Icon name="down" size={15} />
      </button>
      {shown && <TodoLines {...week} kept={drafts} />}
    </div>
  )
}
