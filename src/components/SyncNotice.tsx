import type { Resource } from '../hooks/usePlannerData'
import { useOnline } from '../hooks/useOnline'
import type { OutboxState } from '../lib/outbox'
import { useSpace } from '../lib/space'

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
  const { hasAccount } = useSpace()
  const broken = [
    (failed.agenda || failed.month) && 'your calendar',
    failed.shopping && 'your shopping list',
    failed.goals && 'your goals',
    failed.notes && 'your notes and reminders',
  ].filter(Boolean)
  return (
    <>
      {sync.rejected && (
        <div className="notice error install" role="alert">
          <span>
            {sync.rejected}{' '}
            {!sync.kept
              ? 'couldn’t be saved, so it was undone.'
              : hasAccount
                ? 'couldn’t be sent. It’s still here, on this device.'
                : 'isn’t saved.'}
            {sync.reason && ' ' + sync.reason}
          </span>
          <button onClick={dismiss}>Dismiss</button>
        </div>
      )}
      {/* Nothing of a guest is ever sent. */}
      {!hasAccount ? null : !online ? (
        <div className="notice quiet install" role="status">
          <span>
            <b>You’re offline.</b>{' '}
            {sync.pending
              ? changes(sync.pending) +
                ' kept on this device, and sent when you’re back online.'
              : 'What you change is kept here, and sent when you’re back online.'}
          </span>
        </div>
      ) : sync.waiting ? (
        <div className="notice quiet install" role="status">
          <span>
            {changes(sync.pending)} kept on this device, waiting to be sent.
          </span>
          <button onClick={retry}>Send now</button>
        </div>
      ) : (
        (broken.length > 0 || spaceError) && (
          <div className="notice error install" role="alert">
            <span>
              {broken.length > 0
                ? 'Couldn’t refresh ' +
                  (broken.length > 2 ? 'your books' : broken.join(' or ')) +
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
