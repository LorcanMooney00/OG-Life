import { useSyncExternalStore } from 'react'
import { useOnline } from '../../hooks/useOnline'
import { useNotes } from '../../lib/notes/useNotes'
import { useSpace } from '../../lib/space'
import { outboxFor } from '../../lib/sync'

/** The book's name at the top of the page, or that what was written is kept. */
export function NotesLabel({ name, saved }: { name: string; saved?: string }) {
  const { unsent, refused } = useNotes()
  const outbox = outboxFor(useSpace().me.id)
  const { waiting } = useSyncExternalStore(outbox.subscribe, outbox.snapshot)
  const isOnline = useOnline() && !waiting
  const isHere = (id: string) =>
    isOnline ? refused.includes(id) : unsent.includes(id)
  return (
    <span className="page-label" data-saved={!!saved || undefined}>
      {!saved ? name : isHere(saved) ? 'Saved on this device' : 'Saved'}
    </span>
  )
}
