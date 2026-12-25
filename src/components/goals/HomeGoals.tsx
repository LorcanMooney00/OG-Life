import { Fragment } from 'react'
import { useBegun } from '../../hooks/useBegun'
import { useDraftLine } from '../../hooks/useDraftLine'
import { onOverview } from '../../lib/comingSoon'
import {
  aimsOn,
  dayToShow,
  goalsOn,
  isDone,
  pageOf,
  type Goal,
} from '../../lib/goals'
import { Icon } from '../Design'
import { Count, Tally } from '../Tally'
import type { Kept } from '../WritingLine'
import { HomeGoalList } from './HomeGoalList'

/**
 * Today's goals and what there is to aim for, then this week's goals. Without any
 * for the week that part is left out, and without any at all everything is.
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
  const [day, week] = [pageOf('day', today), pageOf('week', today)]
  const forToday = goalsOn(goals, 'day', today)
  const forWeek = goalsOn(goals, 'week', today)
  const aims = aimsOn(goals, today).open
  const begunToday = useBegun(
    drafts,
    useDraftLine(drafts, 'goals day', day, day),
  )
  const begunWeek = useBegun(
    drafts,
    useDraftLine(drafts, 'goals week', week, week),
  )
  const hasWeek = forWeek.length > 0 || begunWeek
  if (!forToday.length && !aims.length && !begunToday && !hasWeek) return null

  // An aim is not counted. It takes months, and "All done" would never come.
  const tally = (counted: Goal[], page: string, label: string) => {
    const done = counted.filter((goal) => isDone(goal, page)).length
    return (
      counted.length > 0 && (
        <Fragment key={page}>
          <div className="tally-room">
            <Tally done={done} total={counted.length} label={label} />
          </div>
          <Count done={done} total={counted.length} />
        </Fragment>
      )
    )
  }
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

  return (
    <section>
      <div className="week-heading">
        <h2>
          <button className="chapter" onClick={list.open}>
            <span className="underlined">Goals</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        {tally(forToday, day, 'Goals for today done')}
      </div>
      <HomeGoalList
        {...list}
        kind="day"
        goals={[...forToday, ...aims]}
        placeholder="Add something for today"
      />
      {hasWeek && (
        <>
          <div className="week-heading">
            <h3>
              <span className="underlined">For the week</span>
            </h3>
            {tally(forWeek, week, 'Goals for the week done')}
          </div>
          <HomeGoalList
            {...list}
            kind="week"
            goals={forWeek}
            placeholder="Add something for this week"
          />
        </>
      )}
    </section>
  )
}
