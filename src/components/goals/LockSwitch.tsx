import { useId } from 'react'
import { haptic } from '../../lib/haptics'
import { useSpace } from '../../lib/space'
import { Lock } from './Lock'

/** A lock to open and close. While it is open, a partner sees the goal too. */
export function LockSwitch({
  title = 'this',
  shared,
  onChange,
  words,
}: {
  title?: string
  shared: boolean
  onChange: (shared: boolean) => void
  /** Next to it: who can see the goal as it is now. */
  words?: string
}) {
  const id = useId()
  const names = useSpace().partners.map(({ name }) => name)
  return (
    <button
      type="button"
      className="goal-lock"
      role="switch"
      aria-checked={shared}
      // Always the same, or "Just me" would be heard as being off.
      aria-label={`Share ${title} with ${names.join(' and ') || 'a partner'}`}
      aria-describedby={words && id}
      onClick={() => {
        onChange(!shared)
        haptic()
      }}
    >
      <Lock open={shared} />
      {words && <span id={id}>{words}</span>}
    </button>
  )
}
