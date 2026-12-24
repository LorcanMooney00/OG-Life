import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  isOneSignalRuntimeEnabled,
  pushStatus,
  setPushEnabled,
  type PushStatus,
} from '../../lib/onesignal'
import { useSpace } from '../../lib/space'

/** Says so when alerts don't get through to this device, and what to do. */
export function DeviceAlerts() {
  const { id } = useSpace().me
  const [status, setStatus] = useState<PushStatus>()
  // Once turned on it says so, as the button would be gone without a word.
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    if (!isOneSignalRuntimeEnabled()) return
    let current = true
    const look = () =>
      pushStatus(id).then(
        (status) => current && setStatus(status),
        () => {}, // Settings says what is wrong.
      )
    void look()
    window.addEventListener('og:push-change', look)
    return () => {
      current = false
      window.removeEventListener('og:push-change', look)
    }
  }, [id])

  if (status === 'off' || status === 'blocked' || status === 'unsupported')
    return (
      <p>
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
    <p role="status">
      {status === 'on' ? 'Alerts are on for this device.' : 'Turning them on…'}
    </p>
  )
}
