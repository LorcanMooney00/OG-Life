import { haptic } from '../../lib/haptics'
import { step } from '../../lib/shopping/amount'
import { MAX_QUANTITY } from '../../lib/shopping/readLine'

// One stroke of the pen for a minus, and another across it for a plus.
const minus =
  'M5.47 12.29Q8.34 12.24 9.39 12.04Q10.45 11.83 11.56 11.75Q12.67 11.67 14.16 11.83Q15.64 11.99 16.96 12.16Q18.29 12.32 18.79 12.19'
const plus =
  minus +
  'M12.25 4.85Q12.2 7.75 11.95 9.02Q11.7 10.29 11.79 11.34Q11.87 12.4 12.1 13.53Q12.33 14.66 12.18 16.04Q12.04 17.42 11.66 19.3'

/** A number can be one fewer or one more. A note like "500g" can only be written. */
export function HowMany({
  amount,
  onChange,
}: {
  amount: string
  onChange: (amount: string) => void
}) {
  const number = amount.trim() || '1'
  const more = step(number, 1)
  const steps = [
    ['One fewer', minus, step(number, -1)],
    ['One more', plus, more],
  ] as const
  return (
    <div className="slip-line thing-amount">
      <label>
        <span>How many</span>
        <input
          autoComplete="off"
          autoCapitalize="none"
          maxLength={MAX_QUANTITY}
          placeholder="1"
          value={amount}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {more &&
        steps.map(([label, stroke, next]) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            disabled={!next}
            onClick={() => {
              onChange(next!)
              haptic()
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={stroke} />
            </svg>
          </button>
        ))}
    </div>
  )
}
