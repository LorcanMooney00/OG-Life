import { Fragment, useMemo } from 'react'
import { useLeftFirst } from '../../hooks/useLeftFirst'
import { toYmd } from '../../lib/date'
import { aimedAt } from '../../lib/goalIndex'
import { aimsOn, goalsOn, isDone, pageOf, type Goal } from '../../lib/goals'
import { Icon } from '../Design'
import { Count, Tally } from '../Tally'
import type { Kept } from '../WritingLine'
import { GoalDraft } from './GoalDraft'
import { GoalLine } from './GoalLine'
import { JustMe } from './JustMe'

/** Today's goals, this week's, and what there is to aim for. */
export function HomeGoals({
  goals,
  today,
  drafts,
  onChange,
  onWrite,
  open,
}: {
  goals: Goal[]
  today: Date
  drafts: Kept
  onChange: (goals: Goal[]) => void
  onWrite: (goal: Goal) => void
  /** Turns to today in the Goals book. */
  open: () => void
}) {
  const day = toYmd(today)
  const ticked = (goal: Goal) => isDone(goal, pageOf(goal.kind, today))
  const { counted, aims } = useMemo(
    () => ({
      counted: [
        ...goalsOn(goals, 'day', today),
        ...goalsOn(goals, 'week', today),
      ],
      // These take months, and would keep "All done" from ever coming.
      aims: aimsOn(goals, today).open,
    }),
    [goals, today],
  )
  const { shown, isNew, more } = useLeftFirst(
    [...counted, ...aims],
    // The first goals a phone ever gets open it afresh, as a new day does.
    day + !!goals.length,
    ({ id }) => id,
    ticked,
  )
  const done = counted.filter(ticked).length

  return (
    <section>
      <div className="week-heading">
        <h2>
          <button className="chapter" onClick={open}>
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
              {goal.kind === 'week' && 'this week'}
              {goal.kind === 'aim' && aimedAt(goal)} <JustMe goal={goal} />
            </>
          }
          fresh={isNew(goal)}
          onChange={(goal) =>
            onChange(
              goals.map((other) => (other.id === goal.id ? goal : other)),
            )
          }
          open={open}
        />
      ))}
      {more > 0 && (
        <button className="ink-link" onClick={open}>
          See {more} more
        </button>
      )}
      <GoalDraft
        kind="day"
        date={today}
        placeholder="Add something for today"
        kept={drafts}
        onWrite={onWrite}
      />
    </section>
  )
}
