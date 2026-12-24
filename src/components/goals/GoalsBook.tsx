import { mondayOf } from '../../lib/calendarGrid'
import { addDays, parseYmd, toYmd } from '../../lib/date'
import { aimsOn, goalsOn, pageOf, type Goal } from '../../lib/goals'
import { weekName } from '../../lib/weekPlans'
import { useDominantHorizontalSwipe } from '../../hooks/useDominantHorizontalSwipe'
import { Icon, WeekStrip } from '../Design'
import { TurningPage } from '../TurningPage'
import type { Kept } from '../WritingLine'
import { GoalDraft } from './GoalDraft'
import { GoalList } from './GoalList'
import { OldPages } from './OldPages'

/** What to do on a day and in its week, and what to aim for. */
export function GoalsBook({
  goals,
  ready,
  date,
  today,
  drafts,
  select,
  onChange,
}: {
  goals: Goal[]
  /** False until they have been loaded for the first time. */
  ready: boolean
  /** The day it is open on. */
  date: Date
  today: Date
  drafts: Kept
  select: (date: Date) => void
  /** `undo` says what was done, with a way to take it back. */
  onChange: (goals: Goal[], undo?: string) => void
}) {
  const day = toYmd(date)
  const shift = (n: number) => select(addDays(date, n))
  const swipe = useDominantHorizontalSwipe({
    onSwipeLeft: () => shift(1),
    onSwipeRight: () => shift(-1),
  })
  const counts = new Map<string, number>()
  for (let i = 0; i < 7; i++) {
    const d = addDays(mondayOf(date), i)
    counts.set(toYmd(d), goalsOn(goals, 'day', d).length)
  }
  const current = day === toYmd(today)
  const weekday = date.toLocaleDateString(undefined, { weekday: 'long' })
  const title = current
    ? 'Today'
    : day === toYmd(addDays(today, 1))
      ? 'Tomorrow'
      : day === toYmd(addDays(today, -1))
        ? 'Yesterday'
        : weekday
  const week = weekName(date, today)
  const change = (goal: Goal) =>
    onChange(goals.map((other) => (other.id === goal.id ? goal : other)))
  const add = (goal: Goal) => {
    onChange([...goals, goal])
    if (goal.kind === 'day' && goal.start !== day) select(parseYmd(goal.start))
  }
  return (
    <div className="goals-book">
      <TurningPage page={Date.parse(day) / 86400000}>
        <div
          className="goals-page"
          {...swipe}
          onTouchStart={(e) => {
            if (!(e.target as Element).closest('input,.goal-options'))
              swipe.onTouchStart(e)
          }}
        >
          <div className="goals-heading">
            <div>
              <h1>{title}</h1>
              <p>
                {date.toLocaleDateString(undefined, {
                  weekday: current ? 'long' : undefined,
                  day: 'numeric',
                  month: 'long',
                  year:
                    date.getFullYear() !== today.getFullYear()
                      ? 'numeric'
                      : undefined,
                })}
              </p>
            </div>
            <div>
              <button aria-label="Previous day" onClick={() => shift(-1)}>
                <Icon name="prev" />
              </button>
              {!current && <button onClick={() => select(today)}>Today</button>}
              <button aria-label="Next day" onClick={() => shift(1)}>
                <Icon name="next" />
              </button>
            </div>
          </div>
          <WeekStrip
            unit="goal"
            date={date}
            counts={counts}
            onSelect={select}
          />
          {!ready && <p>Loading goals…</p>}
          <OldPages
            goals={goals}
            onBring={(old) =>
              onChange([...goals, ...old], 'Personal pages brought over')
            }
          />
          <GoalList
            heading="For the day"
            page={day}
            goals={goalsOn(goals, 'day', date)}
            onChange={change}
          >
            <GoalDraft
              data-add-here=""
              kind="day"
              date={date}
              placeholder={'Add something for ' + (current ? 'today' : weekday)}
              kept={drafts}
              onWrite={add}
            />
          </GoalList>
          <GoalList
            heading={'For ' + (week === 'this week' ? 'the week' : week)}
            page={pageOf('week', date)}
            goals={goalsOn(goals, 'week', date)}
            onChange={change}
          >
            <GoalDraft
              kind="week"
              date={date}
              placeholder={'Add something for ' + week}
              kept={drafts}
              onWrite={add}
            />
          </GoalList>
          <GoalList
            heading="To aim for"
            page={toYmd(today)}
            goals={aimsOn(goals, today).open}
            onChange={change}
          >
            <GoalDraft
              kind="aim"
              date={today}
              placeholder="Add something to aim for"
              kept={drafts}
              onWrite={add}
            />
          </GoalList>
        </div>
      </TurningPage>
    </div>
  )
}
