import { Fragment } from 'react'
import { useBegun } from '../../hooks/useBegun'
import { useDraftLine } from '../../hooks/useDraftLine'
import { useLeftFirst } from '../../hooks/useLeftFirst'
import { onOverview } from '../../lib/comingSoon'
import { toYmd } from '../../lib/date'
import { aimedAt } from '../../lib/goalIndex'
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
import { GoalDraft } from './GoalDraft'
import { GoalLine } from './GoalLine'
import { JustMe } from './JustMe'

/** Today's goals, this week's, and what there is to aim for, if anything. */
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
  const day = toYmd(today)
  const ticked = (goal: Goal) => isDone(goal, pageOf(goal.kind, today))
  const counted = [
    ...goalsOn(goals, 'day', today),
    ...goalsOn(goals, 'week', today),
  ]
  const { shown, isNew, more } = useLeftFirst(
    // An aim takes months, and would keep "All done" from ever coming.
    [...counted, ...aimsOn(goals, today).open],
    day,
    ({ id }) => id,
    ticked,
  )
  const begun = useBegun(drafts, useDraftLine(drafts, 'goals day', day, day))
  if (!shown.length && !begun) return null
  const done = counted.filter(ticked).length
  const openToday = () => open(today)
  const write = (added: Goal[]) => {
    const [goal] = added
    onChange([...goals, ...added])
    onWritten(goal.id)
    // Neither on this page nor in Upcoming, so turn to where it is.
    if (!onOverview(goal, today)) open(dayToShow(goal, today, today))
  }

  return (
    <section>
      <div className="week-heading">
        <h2>
          <button className="chapter" onClick={openToday}>
            <span className="underlined">Goals</span>{' '}
            <Icon name="next" size={16} />
          </button>
        </h2>
        {counted.length > 0 && (
          <Fragment key={day}>
            <div className="tally-room">
              <Tally done={done} total={counted.length} label="Goals done" />
            </div>
            <Count done={done} total={counted.length} />
          </Fragment>
        )}
      </div>
      {shown.map((goal) => (
        <GoalLine
          key={goal.id}
          goal={goal}
          page={pageOf(goal.kind, today)}
          note={
            <>
              {goal.kind !== 'day' && (
                <span>
                  {goal.kind === 'week' ? 'this week' : aimedAt(goal, today)}
                </span>
              )}{' '}
              <JustMe goal={goal} />
            </>
          }
          fresh={isNew(goal)}
          onChange={(goal) =>
            onChange(
              goals.map((other) => (other.id === goal.id ? goal : other)),
            )
          }
          open={openToday}
        />
      ))}
      {more > 0 && (
        <button className="ink-link" onClick={openToday}>
          See {more} more
        </button>
      )}
      <GoalDraft
        kind="day"
        today={today}
        placeholder="Add something for today"
        kept={drafts}
        onWrite={write}
      />
    </section>
  )
}
