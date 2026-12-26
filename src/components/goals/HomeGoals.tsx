import { Fragment, useState } from 'react'
import { useSinceOpening } from '../../hooks/useSinceOpening'
import { onOverview } from '../../lib/comingSoon'
import {
  aimsOn,
  dayToShow,
  goalsOn,
  isDone,
  pageOf,
  type Goal,
} from '../../lib/goals'
import { Flag } from '../board/Flag'
import { Icon } from '../Design'
import { Count, Tally } from '../Tally'
import type { Kept } from '../WritingLine'
import { AddHere } from './AddHere'
import { HomeGoalList } from './HomeGoalList'
import { useGoalLine, type Asked } from './useGoalLine'

/** The goals on the page of today, and whether something is being written there. */
function usePart(
  kind: 'day' | 'week' | 'month',
  goals: Goal[],
  today: Date,
  drafts: Kept,
  asked: Asked,
) {
  const page = pageOf(kind, today)
  const list = goalsOn(goals, kind, today)
  const done = list.filter((goal) => isDone(goal, page)).length
  const at = useGoalLine(kind, { date: today, today }, drafts, asked)
  const begun = useSinceOpening(at.shown)
  const placeholder =
    'Add something for ' + (kind === 'day' ? 'today' : 'this ' + kind)
  const has = list.length > 0 || begun
  return { kind, page, list, done, at, placeholder, begun, has }
}

/** How much of it is done, and a way to add to it. */
function Score({
  page,
  list,
  done,
  kind,
  at,
  placeholder,
}: ReturnType<typeof usePart>) {
  const label = `Goals for ${kind === 'day' ? 'today' : 'the ' + kind} done`
  return (
    <>
      {list.length > 0 && (
        <Fragment key={page}>
          <div className="tally-room">
            <Tally done={done} total={list.length} label={label} />
          </div>
          <Count done={done} total={list.length} />
        </Fragment>
      )}
      <AddHere label={placeholder} at={at} />
    </>
  )
}

/**
 * Today's goals and what there is to aim for, then this week's and this month's.
 * A part with nothing in it is left out, and without any at all everything is.
 */
export function HomeGoals({
  goals,
  today,
  drafts,
  onChange,
  onWritten,
  open,
}: {
  goals: Goal[]
  today: Date
  drafts: Kept
  onChange: (goals: Goal[]) => void
  onWritten: (id: string) => void
  /** Turns to a day in the Goals book. */
  open: (date: Date) => void
}) {
  const asked = useState('')
  const day = usePart('day', goals, today, drafts, asked)
  const week = usePart('week', goals, today, drafts, asked)
  const month = usePart('month', goals, today, drafts, asked)
  // A month is long, so once all of it is done it is gone the next time.
  const hadLeft = useSinceOpening(month.done < month.list.length)
  const longer = [week, month].filter(
    ({ kind, has, begun }) => has && (kind === 'week' || hadLeft || begun),
  )
  // An aim is not counted. It takes months, and "All done" would never come.
  const aims = aimsOn(goals, today).open
  if (!day.has && !aims.length && !longer.length) return null

  const list = {
    today,
    drafts,
    onChange: (goal: Goal) =>
      onChange(goals.map((other) => (other.id === goal.id ? goal : other))),
    onWrite(added: Goal[]) {
      const [goal] = added
      onChange([...goals, ...added])
      onWritten(goal.id)
      // Neither on this page nor in Upcoming, so turn to where it is.
      if (!onOverview(goal, today)) open(dayToShow(goal, today, today))
    },
    open: () => open(today),
  }

  const left = [day, ...longer].reduce(
    (sum, { list, done }) => sum + list.length - done,
    0,
  )
  return (
    <section data-pen="green">
      <Flag to="right">{left ? `Goals · ${left} to go` : 'Goals'}</Flag>
      <div className="week-heading">
        <h2>
          <button className="chapter" onClick={list.open}>
            <span className="underlined">Goals</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        <Score {...day} />
      </div>
      <HomeGoalList
        {...list}
        kind="day"
        goals={[...day.list, ...aims]}
        placeholder={day.placeholder}
        at={day.at}
      />
      {longer.map((part) => (
        <Fragment key={part.kind}>
          <div className="week-heading">
            <h3>
              <span className="underlined">For the {part.kind}</span>
            </h3>
            <Score {...part} />
          </div>
          <HomeGoalList
            {...list}
            kind={part.kind}
            goals={part.list}
            placeholder={part.placeholder}
            at={part.at}
          />
        </Fragment>
      ))}
    </section>
  )
}
