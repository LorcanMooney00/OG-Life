import { readyLibrary } from '../../scene/library'
import { isAway } from './mover'

/** So long nothing has changed, and nothing moves, in milliseconds. */
const CALM = 200

/**
 * Remembers the board while the reader still looks for a book on the shelf. That holds a
 * phone up for a moment, which they would notice right as the book that they tap on begins
 * to move. `keep` does it, and says whether all that goes on the board was there.
 */
export function keepEarly(view: HTMLElement, keep: () => boolean) {
  let isKept = false
  let later = 0
  const wait = () => {
    clearTimeout(later)
    later = window.setTimeout(look, CALM)
  }
  const look = () => {
    // In front of the board they may still be writing on it.
    if (!isAway(view)) isKept = false
    else if (readyLibrary()?.busy) wait()
    else now()
  }
  const change = () => {
    isKept = false
    wait()
  }
  /** Does it now, unless that would be the same once more. */
  const now = () => {
    if (changes.takeRecords().length) isKept = false
    if (!isKept) isKept = keep() && isAway(view)
  }

  const changes = new MutationObserver(change)
  // The scene moves the board itself.
  for (const part of view.querySelector('.whiteboard')!.children)
    changes.observe(part, {
      ...{ subtree: true, childList: true, characterData: true },
      attributes: true,
    })
  const turns = new MutationObserver(wait)
  const stage = view.closest('.book-stage')
  if (stage) turns.observe(stage, { attributeFilter: ['data-drawn'] })
  window.addEventListener('resize', change)
  return {
    now,
    stop() {
      now()
      clearTimeout(later)
      changes.disconnect()
      turns.disconnect()
      window.removeEventListener('resize', change)
    },
  }
}
