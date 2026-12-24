import type { Goal } from '../../lib/goals'
import { haptic } from '../../lib/haptics'
import { PenLoop } from '../Tally'

const kinds = {
  day: 'On a day',
  week: 'Any day of a week',
  aim: 'To aim for',
}

/** Whether a goal has a day, has a week, or is something to reach. */
export function GoalKind({
  kind,
  onChange,
}: {
  kind: Goal['kind']
  onChange: (kind: Goal['kind']) => void
}) {
  return (
    <fieldset className="goal-options">
      <legend className="sr-only">When</legend>
      {(Object.keys(kinds) as Goal['kind'][]).map((value) => (
        <label key={value}>
          <input
            type="radio"
            name="kind"
            checked={kind === value}
            onChange={() => {
              onChange(value)
              haptic()
            }}
          />
          <span>
            {kinds[value]}
            <PenLoop />
          </span>
        </label>
      ))}
    </fieldset>
  )
}
