import { useState } from 'react'
import { useDominantHorizontalSwipe } from '../../hooks/useDominantHorizontalSwipe'
import { mondayOf } from '../../lib/calendarGrid'
import { addDays, toYmd } from '../../lib/date'
import {
  aimsOn,
  dayToShow,
  goalsOn,
  leftOver,
  pageOf,
  turn,
  type Goal,
} from '../../lib/goals'
import { monthName } from '../../lib/months'
import { weekName } from '../../lib/weekPlans'
import { WeekStrip } from '../Design'
import { Leftovers } from '../Leftovers'
import { TurningPage } from '../TurningPage'
import type { Kept } from '../WritingLine'
import { Aims } from './Aims'
import { ComingUp } from './ComingUp'
import { GoalDraft } from './GoalDraft'
import { GoalList } from './GoalList'
import { GoalsHeading } from './GoalsHeading'
import { OldPages } from './OldPages'
import { useGoalSlip } from './useGoalSlip'

/** What to do on a day, in its week and in its month, and what to aim for. */
export function GoalsBook({
  goals,
  ready,
  failed,
  date,
  today,
  drafts,
  select,
  bring,
  onChange,
}: {
  goals: Goal[]
  /** False until they have been loaded for the first time. */
  ready: boolean
  failed: boolean
  /** The day it is open on. */
  date: Date
  today: Date
  drafts: Kept
  select: (date: Date) => void
  /** Brings that place on the page into view. */
  bring: (place: string) => void
  /** `undo` says what was done, with a way to take it back. */
  onChange: (goals: Goal[], undo?: string) => void
}) {
  const day = toYmd(date)
  const swipe = useDominantHorizontalSwipe({
    onSwipeLeft: () => select(addDays(date, 1)),
    onSwipeRight: () => select(addDays(date, -1)),
  })
  const counts = new Map(
    Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i)).map(
      (d) => [toYmd(d), goalsOn(goals, 'day', d).length] as const,
    ),
  )
  const [fresh, setFresh] = useState<string[]>([])
  const change = (changed: Goal[], undo?: string) =>
    onChange(
      goals.map((goal) => changed.find(({ id }) => id === goal.id) ?? goal),
      undo,
    )
  /** Turns to where it is now, or it would seem to be gone. */
  const follow = (goal: Goal) => {
    const there = dayToShow(goal, date, today)
    if (there !== date) select(there)
  }
  const add = (added: Goal[]) => {
    onChange([...goals, ...added])
    setFresh(added.map(({ id }) => id))
    follow(added[0])
  }
  const longer = [
    { kind: 'week', name: weekName(date, today) },
    { kind: 'month', name: monthName(date, today) },
  ] as const
  const moveLeft = (left: Goal[], kind: 'week' | 'month') => {
    const start = pageOf(kind, today)
    onChange(
      goals.map((goal) => (left.includes(goal) ? { ...goal, start } : goal)),
      (left.length === 1 ? left[0].title : left.length + ' goals') +
        ' moved to this ' +
        kind,
    )
    setFresh(left.map(({ id }) => id))
  }
  const { open, openBell, slip } = useGoalSlip({
    goals,
    date,
    today,
    onChange,
    onMoved(goal) {
      follow(goal)
      // An aim that was reached before today is folded away.
      if (goal.kind !== 'aim' || aimsOn([goal], today).open.length)
        bring(`[data-plan='${goal.id}']`)
    },
  })

  const list = {
    today,
    fresh,
    onChange: (...changed: Goal[]) => change(changed),
    onLock: (goal: Goal, undo: string) => change([goal], undo),
    onOpen: open,
    onBell: openBell,
  }
  return (
    <div className="goals-book">
      <TurningPage page={Date.parse(day) / 86400000}>
        <div
          className="goals-page"
          {...swipe}
          onTouchStart={(e) => {
            if (
              !(e.target as Element).closest('input,.goal-options,.goal-grip')
            )
              swipe.onTouchStart(e)
          }}
          onAnimationEnd={(e) => {
            if (e.animationName === 'goal-written') setFresh([])
          }}
        >
          <GoalsHeading date={date} today={today} select={select} />
          <WeekStrip
            unit="goal"
            date={date}
            counts={counts}
            onSelect={select}
          />
          {!ready ? (
            <p role="status" className="goals-loading">
              {failed ? 'Your goals couldn’t be loaded.' : 'Loading goals…'}
            </p>
          ) : (
            <>
              <OldPages
                goals={goals}
                onBring={(old) =>
                  onChange([...goals, ...old], 'Personal pages brought over')
                }
              />
              <GoalList
                {...list}
                kind="day"
                heading="For the day"
                date={date}
                goals={goalsOn(goals, 'day', date)}
              >
                <GoalDraft
                  data-add-here=""
                  kind="day"
                  today={today}
                  date={date}
                  placeholder={
                    'Add something for ' +
                    (day === toYmd(today)
                      ? 'today'
                      : date.toLocaleDateString(undefined, { weekday: 'long' }))
                  }
                  kept={drafts}
                  onWrite={add}
                />
              </GoalList>
              {longer.map(({ kind, name }) => {
                const isNow = name === 'this ' + kind
                const left = isNow ? leftOver(goals, kind, today) : []
                return (
                  <GoalList
                    {...list}
                    key={kind}
                    kind={kind}
                    heading={'For ' + (isNow ? 'the ' + kind : name)}
                    date={date}
                    goals={goalsOn(goals, kind, date)}
                  >
                    <Leftovers
                      count={left.length}
                      from={kind}
                      onShow={() => select(turn(kind, today, -1))}
                      onMove={() => moveLeft(left, kind)}
                    />
                    <GoalDraft
                      kind={kind}
                      today={today}
                      date={date}
                      placeholder={'Add something for ' + name}
                      kept={drafts}
                      onWrite={add}
                    />
                  </GoalList>
                )
              })}
              <ComingUp
                goals={goals}
                date={date}
                today={today}
                select={select}
              />
              <Aims {...list} goals={goals}>
                <GoalDraft
                  kind="aim"
                  today={today}
                  placeholder="Add something to aim for"
                  kept={drafts}
                  onWrite={add}
                />
              </Aims>
            </>
          )}
        </div>
      </TurningPage>
      {slip}
    </div>
  )
}
