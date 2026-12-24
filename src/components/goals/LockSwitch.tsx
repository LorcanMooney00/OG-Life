import type { ReactNode } from 'react'
import { haptic } from '../../lib/haptics'
import { Lock } from './Lock'

/** A lock to open and close. While it is open, a partner sees the goal too. */
export function LockSwitch({
  shared,
  onChange,
  children,
}: {
  shared: boolean
  onChange: (shared: boolean) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="goal-lock"
      role="switch"
      aria-checked={shared}
      onClick={() => {
        onChange(!shared)
        haptic()
      }}
    >
      <Lock open={shared} />
      {children}
    </button>
  )
}
