import type { Who } from '../../lib/notes/contents'
import { useSpace } from '../../lib/space'

/** What people are called in this book: "You" for the reader, and others by name. */
export function useWho(): Who {
  const { me, partners } = useSpace()
  return (id) =>
    id === me.id
      ? 'You'
      : (partners.find((person) => person.id === id)?.name ?? 'Partner')
}
