import { haptic } from '../../lib/haptics'
import { PenLoop } from '../Tally'
import { keepHeight } from './keepHeight'

/** What something new with a day is to be. */
export function EventOrReminder({
  isReminder,
  onChange,
}: {
  isReminder: boolean
  onChange: (isReminder: boolean) => void
}) {
  return (
    <fieldset className="goal-options">
      <legend className="sr-only">What to add</legend>
      {['Event', 'Reminder'].map((kind, i) => (
        <label key={kind}>
          <input
            type="radio"
            name="kind"
            checked={+isReminder === i}
            onChange={(e) => {
              keepHeight(e.target)
              onChange(!!i)
              haptic()
            }}
          />
          <span>
            {kind}
            <PenLoop />
          </span>
        </label>
      ))}
    </fieldset>
  )
}
