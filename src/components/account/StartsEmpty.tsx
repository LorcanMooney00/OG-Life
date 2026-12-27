import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toAccount } from '../../lib/account/goingOn'
import { leftHere } from '../../lib/guest/bringAlong'
import { isForgetful } from '../../lib/guest/forgetful'
import { useSpace } from '../../lib/space'

/** An iPhone keeps what is on the Home Screen apart from its browser. */
export function StartsEmpty() {
  const { hasAccount } = useSpace()
  const [hasWritten] = useState(() => isForgetful() && leftHere().length > 0)
  if (hasAccount || !hasWritten) return null
  return (
    <p>
      On the Home Screen it starts empty. With an account, what you’ve written
      here is there too.{' '}
      <Link className="ink-link" {...toAccount('keep')}>
        Create one
      </Link>
    </p>
  )
}
