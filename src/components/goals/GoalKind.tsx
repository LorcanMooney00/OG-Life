import type { Goal } from '../../lib/goals'
import { PenChoices } from '../PenChoices'

const kinds = [
  ['day', 'On a day'],
  ['week', 'Any day of a week'],
  ['aim', 'To aim for'],
] as const

/** Whether a goal has a day, has a week, or is something to reach. */
export function GoalKind({
  kind,
  onChange,
}: {
  kind: Goal['kind']
  onChange: (kind: Goal['kind']) => void
}) {
  return (
    <PenChoices
      legend="When"
      name="kind"
      choices={kinds}
      picked={kind}
      onPick={onChange}
    />
  )
}
