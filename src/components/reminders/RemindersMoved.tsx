import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { addressOf } from '../../lib/addresses'
import type { Reminder } from '../../lib/reminders'
import { useSpace } from '../../lib/space'

/**
 * Reminders had their place in the Notes book once. This says where they are, on
 * each device the first time that its contents are opened, and never again.
 */
export function RemindersMoved({
  reminders,
  ready,
}: {
  reminders: Reminder[]
  ready: boolean
}) {
  const { prefs, customize } = useSpace()
  const [isShown, setIsShown] = useState(false)
  const isFirstTime = ready && !prefs.remindersMoved
  if (isFirstTime && !isShown && reminders.some(({ done }) => !done))
    setIsShown(true)
  useEffect(() => {
    if (isFirstTime) customize({ remindersMoved: true })
  }, [isFirstTime, customize])
  if (!isShown) return null
  return (
    <div className="notice quiet install" role="status">
      <span>
        Your reminders are in the Calendar’s{' '}
        <Link to={addressOf('agenda')}>agenda</Link> now, on their day.
      </span>
      <button onClick={() => setIsShown(false)}>Dismiss</button>
    </div>
  )
}
