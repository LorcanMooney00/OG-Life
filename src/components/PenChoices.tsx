import { haptic } from '../lib/haptics'
import { PenLoop } from './Tally'

/** A few words in a row, with a loop drawn round the one that is picked. */
export function PenChoices<T extends string | number>({
  legend,
  name,
  choices,
  picked,
  onPick,
}: {
  legend: string
  name: string
  choices: readonly (readonly [T, string])[]
  picked: T
  onPick: (value: T) => void
}) {
  return (
    <fieldset className="goal-options">
      <legend className="sr-only">{legend}</legend>
      {choices.map(([value, words]) => (
        <label key={value}>
          <input
            type="radio"
            name={name}
            value={value}
            checked={picked === value}
            onChange={() => {
              onPick(value)
              haptic()
            }}
          />
          <span>
            {words}
            <PenLoop />
          </span>
        </label>
      ))}
    </fieldset>
  )
}
