import type { EditorState } from 'prosemirror-state'
import { useEffect, useState } from 'react'

type Writing = typeof import('./writing/openPage')
let writing: Writing | undefined
let coming: Promise<Writing | undefined> | undefined

/** In the session once the app was loaded again for it, until it has come. */
const AGAIN = 'og:loaded-again'
/** When the book is seen to open as the app starts, and when it is open. */
const OPENING = 250
const OPEN = 6000

function fetchIt() {
  coming ??= import('./writing/openPage').then(
    (here) => {
      try {
        sessionStorage.removeItem(AGAIN)
      } catch {
        /* Then nothing was put there. */
      }
      return (writing = here)
    },
    () => (coming = undefined),
  )
  return coming
}

/**
 * An update gives the file another name, which only the app as it is now can know. So it
 * is loaded again, but only once, and only if there is something to load it from.
 */
async function startAgain() {
  try {
    if (sessionStorage.getItem(AGAIN)) return false
    await fetch('/', { cache: 'no-store' })
    sessionStorage.setItem(AGAIN, 'yes')
    location.reload()
    return true
  } catch {
    return false
  }
}

/**
 * What it takes to write on a page is fetched on its own, as it is not needed to read
 * one. Gives `null` when it can't be had for now.
 */
export async function fetchWriting() {
  return (await fetchIt()) ?? ((await startAgain()) ? undefined : null)
}

/**
 * An update can take it away within a second of the start, so it is fetched before
 * anyone asks for it. The copy on this device is quick. Without one it can wait.
 */
export function fetchWritingSoon() {
  const hasCopy = navigator.serviceWorker?.controller
  const later = setTimeout(fetchIt, hasCopy ? OPENING : OPEN)
  return () => clearTimeout(later)
}

export function useWriting() {
  const [here, setHere] = useState<Writing | null | undefined>(writing)
  useEffect(() => {
    const look = () => void fetchWriting().then(setHere)
    look()
    window.addEventListener('online', look)
    return () => window.removeEventListener('online', look)
  }, [])
  return here
}

/** How each page was left, with all that can be undone on it. */
export const leftPages = new Map<string, EditorState>()

export const forgetUndo = () => leftPages.clear()
