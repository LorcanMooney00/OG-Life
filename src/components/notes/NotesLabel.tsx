import { useSyncExternalStore } from 'react'
import { useOnline } from '../../hooks/useOnline'
import { useNotes } from '../../lib/notes/useNotes'
import { useSpace } from '../../lib/space'
import { outboxFor } from '../../lib/sync'

/** The book's name at the top of the page, or that what was written is kept. */
export function NotesLabel({ name, saved }: { name: string; saved?: string }) {
  const { unsent } = useNotes()
  const outbox = outboxFor(useSpace().me.id)
  const { waiting } = useSyncExternalStore(outbox.subscribe, outbox.snapshot)
  const isOnline = useOnline() && !waiting
  return (
    <span className="page-label" data-saved={!!saved || undefined}>
      {!saved
        ? name
        : isOnline || !unsent.includes(saved)
          ? 'Saved'
          : 'Saved on this device'}
    </span>
  )
}
