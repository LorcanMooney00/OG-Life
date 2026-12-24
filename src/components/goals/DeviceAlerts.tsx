import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  isOneSignalRuntimeEnabled,
  pushStatus,
  setPushEnabled,
  type PushStatus,
} from '../../lib/onesignal'
import { useSpace } from '../../lib/space'

/** The button that was pressed is gone, and the focus with it. */
const catchFocus = (words: HTMLElement | null) => {
  if (document.activeElement === document.body) words?.focus()
}

/** Says so when alerts don't get through to this device, and what to do. */
export function DeviceAlerts() {
  const { id } = useSpace().me
  const [status, setStatus] = useState<PushStatus>()
  // Once turned on it says so, as the button would be gone without a word.
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    if (!isOneSignalRuntimeEnabled()) return
    let current = true
    let timer = 0
    let looks = 0
    const look = () => {
      window.clearTimeout(timer)
      pushStatus(id).then(
        (status) => {
          if (!current) return
          // It doesn't always say so when a device is ready.
          const waits = status === 'pending' && looks++ < 8
          if (waits) timer = window.setTimeout(look, 2000)
          setStatus(status === 'pending' && !waits ? 'blocked' : status)
        },
        () => {}, // Settings says what is wrong.
      )
    }
    look()
    window.addEventListener('og:push-change', look)
    return () => {
      current = false
      window.clearTimeout(timer)
      window.removeEventListener('og:push-change', look)
    }
  }, [id])

  if (status === 'off' || status === 'blocked' || status === 'unsupported')
    return (
      <p key={status} tabIndex={-1} ref={asked ? catchFocus : undefined}>
        {status === 'unsupported'
          ? 'Alerts can’t be shown in this browser.'
          : 'Alerts are off on this device.'}{' '}
        {status === 'off' ? (
          <button
            type="button"
            className="ink-link"
            onClick={() => {
              // Straight from the tap, or the browser won't ask. Whatever is in
              // the way, Settings says so.
              setPushEnabled(true).catch(() => setStatus('blocked'))
              setAsked(true)
            }}
          >
            Turn them on
          </button>
        ) : (
          <Link className="ink-link" to="/app/settings#notifications">
            See Settings
          </Link>
        )}
      </p>
    )
  if (!asked) return null
  return (
    <p role="status" tabIndex={-1} ref={catchFocus}>
      {status === 'on' ? 'Alerts are on for this device.' : 'Turning them on…'}
    </p>
  )
}
