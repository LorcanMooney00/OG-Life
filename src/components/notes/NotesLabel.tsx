import { useSyncExternalStore } from 'react'
import { useOnline } from '../../hooks/useOnline'
import { useNotes } from '../../lib/notes/useNotes'
import { useSpace } from '../../lib/space'
import { outboxFor } from '../../lib/sync'

/** The book's name at the top of the page, or that what was written is kept. */
export function NotesLabel({ name, saved }: { name: string; saved?: string }) {
  const { hasAccount, me } = useSpace()
  const { unsent, refused } = useNotes()
  const outbox = outboxFor(me.id)
  const { waiting } = useSyncExternalStore(outbox.subscribe, outbox.snapshot)
  const isOnline = useOnline() && !waiting
  const words = (id: string) => {
    if (!hasAccount) return unsent.includes(id) ? 'Not saved' : 'Saved'
    const isHere = (isOnline ? refused : unsent).includes(id)
    return isHere ? 'Saved on this device' : 'Saved'
  }
  return (
    <span className="page-label" data-saved={!!saved || undefined}>
      {saved ? words(saved) : name}
    </span>
  )
}
