import { useLeftFirst } from '../../hooks/useLeftFirst'
import { aimedAt } from '../../lib/goalIndex'
import { isDone, pageOf, type Goal } from '../../lib/goals'
import type { Kept } from '../WritingLine'
import { GoalDraft } from './GoalDraft'
import { GoalLine } from './GoalLine'
import { JustMe } from './JustMe'

/** Goals on the Overview, what is left to do first, and room for more. */
export function HomeGoalList({
  kind,
  goals,
  today,
  placeholder,
  drafts,
  onChange,
  onWrite,
  open,
}: {
  /** What is written here is for today, for this week or for this month. */
  kind: 'day' | 'week' | 'month'
  goals: Goal[]
  today: Date
  placeholder: string
  drafts: Kept
  onChange: (goal: Goal) => void
  onWrite: (goals: Goal[]) => void
  open: () => void
}) {
  const { shown, isNew, more } = useLeftFirst(
    goals,
    pageOf(kind, today),
    ({ id }) => id,
    (goal) => isDone(goal, pageOf(goal.kind, today)),
  )
  return (
    <>
      {shown.map((goal) => (
        <GoalLine
          key={goal.id}
          goal={goal}
          page={pageOf(goal.kind, today)}
          note={
            <>
              {goal.kind === 'aim' && <span>{aimedAt(goal, today)}</span>}{' '}
              <JustMe goal={goal} />
            </>
          }
          fresh={isNew(goal)}
          onChange={onChange}
          open={open}
        />
      ))}
      {more > 0 && (
        <button className="ink-link" onClick={open}>
          See {more} more
        </button>
      )}
      <GoalDraft
        kind={kind}
        today={today}
        placeholder={placeholder}
        kept={drafts}
        onWrite={onWrite}
      />
    </>
  )
}
