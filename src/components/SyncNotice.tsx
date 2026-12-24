import type { Resource } from '../hooks/usePlannerData'
import { useOnline } from '../hooks/useOnline'
import type { OutboxState } from '../lib/outbox'

const changes = (n: number) => n + (n === 1 ? ' change' : ' changes')

/** Says what happened to the person's data, and only when they need to know. */
export function SyncNotice({
  sync,
  failed,
  hasSaved,
  spaceError,
  retry,
  dismiss,
}: {
  sync: OutboxState
  failed: Partial<Record<Resource, boolean>>
  hasSaved: boolean
  spaceError: string
  retry: () => void
  dismiss: () => void
}) {
  const online = useOnline()
  const broken = [
    (failed.agenda || failed.month) && 'your calendar',
    failed.shopping && 'your shopping list',
    failed.goals && 'your goals',
  ].filter(Boolean)
  return (
    <>
      {sync.rejected && (
        <div className="notice error install" role="alert">
          <span>
            {sync.rejected} couldn’t be saved, so it was undone.
            {sync.reason && ' ' + sync.reason}
          </span>
          <button onClick={dismiss}>Dismiss</button>
        </div>
      )}
      {!online ? (
        <div className="notice quiet install" role="status">
          <span>
            <b>You’re offline.</b>{' '}
            {sync.pending
              ? changes(sync.pending) +
                ' saved on this device. We’ll sync when you’re back online.'
              : 'Calendar, shopping and goal changes will sync when you’re back online.'}
          </span>
        </div>
      ) : sync.waiting ? (
        <div className="notice quiet install" role="status">
          <span>
            {changes(sync.pending)} saved on this device, waiting to sync.
          </span>
          <button onClick={retry}>Sync now</button>
        </div>
      ) : (
        (broken.length > 0 || spaceError) && (
          <div className="notice error install" role="alert">
            <span>
              {broken.length > 0
                ? 'Couldn’t refresh ' +
                  broken.join(' or ') +
                  '.' +
                  (hasSaved ? ' You’re seeing the last saved version.' : '')
                : spaceError}
            </span>
            <button onClick={retry}>Try again</button>
          </div>
        )
      )}
    </>
  )
}
