import { useEffect, useSyncExternalStore } from 'react'
import { outboxFor } from '../../lib/sync'
import { PageHeading } from '../account/PageHeading'

/**
 * What comes along is being sent. The lists of an account that was made elsewhere only
 * open after that, and a board with nothing on it would look as if all was gone. Without
 * a connection there is no end to it, and then the planner says so.
 */
export function OnItsWay({
  userId,
  onArrived,
}: {
  userId: string
  onArrived: () => void
}) {
  const outbox = outboxFor(userId)
  const { pending, waiting } = useSyncExternalStore(
    outbox.subscribe,
    outbox.snapshot,
  )
  const isOver = !pending || waiting
  useEffect(() => {
    if (isOver) onArrived()
  }, [isOver, onArrived])
  return (
    <>
      <PageHeading>Bringing it along…</PageHeading>
      <p>{pending} still to go.</p>
    </>
  )
}
