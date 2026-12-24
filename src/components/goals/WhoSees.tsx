import { haptic } from '../../lib/haptics'
import { useSpace } from '../../lib/space'
import { PenLoop } from '../Tally'

/** Who gets to see a goal. There is nothing to choose without a partner. */
export function WhoSees({
  shared,
  onChange,
}: {
  shared: boolean
  onChange: (shared: boolean) => void
}) {
  const { partners } = useSpace()
  if (!partners.length) return null
  const everyone = partners.length > 1 ? 'All of us' : 'Both of us'
  return (
    <fieldset className="goal-options">
      <legend className="sr-only">Who can see it</legend>
      {['Just me', everyone].map((name, i) => (
        <label key={name}>
          <input
            type="radio"
            name="who"
            checked={shared === !!i}
            onChange={() => {
              onChange(!!i)
              haptic()
            }}
          />
          <span>
            {name}
            <PenLoop />
          </span>
        </label>
      ))}
    </fieldset>
  )
}
