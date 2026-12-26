import { useState } from 'react'
import { oneTooMany, type Heavy } from '../lib/heavy'

/** What comes of it, unless it is that things keep still. */
const PLAINER: Partial<Record<Heavy, string>> = {
  start: 'the shelf is plain',
  photo: 'the album shows no pictures',
}
/** Somebody has read it, and may have been in the settings since. */
let isRead = false

/** Says why the app is not as it was, at the start that comes after one end too many. */
export function LeftOut() {
  const [isShown, setIsShown] = useState(!isRead)
  if (!oneTooMany || !isShown) return null
  return (
    <div className="notice quiet install" role="status">
      <span>
        This device ran short of memory, so{' '}
        {PLAINER[oneTooMany] ?? 'things keep still'} until you open OG Life
        again.
      </span>
      <button
        onClick={() => {
          isRead = true
          setIsShown(false)
        }}
      >
        Dismiss
      </button>
    </div>
  )
}
