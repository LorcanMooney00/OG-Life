import { useState } from 'react'
import type { Reason } from '../../lib/account/goingOn'
import { leftHere } from '../../lib/guest/bringAlong'

const reasons: Record<Reason, string> = {
  partner: 'You and your partner each need one to plan together.',
  alerts: 'You need one to get alerts.',
  keep: 'What you’ve written is only on this device, and this browser clears it after a week without a visit. With an account it’s kept.',
}

/** Says to a guest what an account is good for. */
export function WhyAccount({ why = 'partner' }: { why?: Reason }) {
  const [hasWritten] = useState(() => leftHere().length > 0)
  return (
    <p>
      {reasons[why]}
      {why !== 'keep' && hasWritten && ' What you’ve written here comes along.'}
    </p>
  )
}
