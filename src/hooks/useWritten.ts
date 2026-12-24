import { useState } from 'react'

/**
 * The goals that were written while this page was open, so that there is always
 * room for them. `added` is the one that was written last from the + menu.
 */
export function useWritten(added?: string) {
  const [written, setWritten] = useState<string[]>([])
  const [last, setLast] = useState(added)
  const onWritten = (id: string) => setWritten([...written, id])
  if (added && added !== last) {
    setLast(added)
    onWritten(added)
  }
  return { written, onWritten }
}
