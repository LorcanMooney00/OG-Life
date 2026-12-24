import { useSyncExternalStore } from 'react'
import { useSpace } from '../space'
import { notesFor } from './saving/store'

/** What is in the Notes book, and the ways to change it. */
export function useNotes() {
  const { me } = useSpace()
  const notes = notesFor(me.id)
  const state = useSyncExternalStore(notes.subscribe, notes.snapshot)
  return { ...state, book: notes }
}
