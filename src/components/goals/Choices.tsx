import { haptic } from '../../lib/haptics'
import { PenLoop } from '../Tally'

/** A few answers written out in a row, with the one that is picked ringed. */
export function Choices<T extends string>({
  legend,
  name,
  choices,
  value,
  onChange,
}: {
  legend: string
  name: string
  choices: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="goal-options">
      <legend className="sr-only">{legend}</legend>
      {(Object.keys(choices) as T[]).map((choice) => (
        <label key={choice}>
          <input
            type="radio"
            name={name}
            checked={value === choice}
            onChange={() => {
              onChange(choice)
              haptic()
            }}
          />
          <span>
            {choices[choice]}
            <PenLoop />
          </span>
        </label>
      ))}
    </fieldset>
  )
}
