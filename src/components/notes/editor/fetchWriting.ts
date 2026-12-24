import type { EditorState } from 'prosemirror-state'
import { useEffect, useState } from 'react'

type Writing = typeof import('./writing/openPage')
let writing: Writing | undefined
let coming: Promise<Writing | undefined> | undefined

/**
 * What it takes to write on a page is fetched on its own, as it is not needed to read
 * one. Called where pages are chosen, it is there before the first one opens.
 */
export function fetchWriting() {
  coming ??= import('./writing/openPage').then(
    (here) => (writing = here),
    () => (coming = undefined),
  )
  return coming
}

export function useWriting() {
  const [here, setHere] = useState(writing)
  useEffect(() => {
    if (!here) void fetchWriting().then(setHere)
  }, [here])
  return here
}

/** How each page was left, with all that can be undone on it. */
export const leftPages = new Map<string, EditorState>()

/** For when the book is closed: there is nothing to undo any more. */
export const forgetUndo = () => leftPages.clear()
