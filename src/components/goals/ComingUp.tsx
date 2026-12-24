import { useState } from 'react'
import { inMonth } from '../../lib/calendarGrid'
import { addDays, dateFormat, farDateFormat, toYmd } from '../../lib/date'
import { comingUp, type Goal } from '../../lib/goals'
import { whichWeek } from '../../lib/weekPlans'
import { Icon } from '../Design'
import { PlanText } from '../PlanLine'

const ROOM = 4
const shortDay = dateFormat({ weekday: 'short', day: 'numeric' })
const inAnotherMonth = farDateFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const dayAndMonth = farDateFormat({ day: 'numeric', month: 'short' })

function whenNext(kind: Goal['kind'], next: Date, open: Date, today: Date) {
  if (kind === 'week') {
    const week = whichWeek(next, today)
    return week === 'that week'
      ? 'Week of ' + dayAndMonth(next, today)
      : week[0].toUpperCase() + week.slice(1)
  }
  if (toYmd(next) === toYmd(today)) return 'Today'
  if (toYmd(next) === toYmd(addDays(today, 1))) return 'Tomorrow'
  return inMonth(next, open.getFullYear(), open.getMonth())
    ? shortDay(next)
    : inAnotherMonth(next, today)
}

/** What is not on the open page, each with the next time it comes. */
export function ComingUp({
  goals,
  date,
  today,
  select,
}: {
  goals: Goal[]
  /** The day the book is open on. */
  date: Date
  today: Date
  select: (date: Date) => void
}) {
  const [all, setAll] = useState(false)
  const next = comingUp(goals, date).map(({ goal, date: day }) => ({
    goal,
    day,
    when: whenNext(goal.kind, day, date, today),
  }))
  if (!next.length) return null
  const more = next.length - ROOM
  return (
    <section className="goal-list coming-up">
      <div className="chapter">
        <h2>Coming up</h2>
      </div>
      {(all ? next : next.slice(0, ROOM)).map(({ goal, day, when }, i) => {
        const again = next[i - 1]?.when === when
        return (
          <button
            key={goal.id}
            className="writing-line plan-line"
            onClick={() => select(day)}
          >
            <small>
              {again && <i aria-hidden="true">”</i>}
              <span className={again ? 'sr-only' : ''}>{when}</span>
            </small>
            <PlanText note={null}>{goal.title}</PlanText>
          </button>
        )
      })}
      {more > 0 && (
        <button
          className="goal-fold"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'Show fewer' : `${more} more`} <Icon name="down" size={15} />
        </button>
      )}
    </section>
  )
}
