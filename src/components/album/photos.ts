import {
  subjectsOn,
  type AlbumPage,
  type Subject,
} from '../../lib/bricks/album'
import type { Stone } from '../../lib/bricks/stones'
import { heavy, isLeftOut } from '../../lib/heavy'
import { prepareLibrary, readyLibrary } from '../../scene/library'

/** What was taken since the app was opened, by what is on it. */
const taken = new Map<string, string>()
const nameOf = (subject: Subject) => JSON.stringify(subject)
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

export const photoOf = (subject: Subject) => taken.get(nameOf(subject))

/** One after the other, as each of them holds up the page for a moment. */
let last: Promise<unknown> = Promise.resolve()

/** A page of the album is on its way, see `TurningPage`. That takes a phone as much memory
 * as the photos do, so the two had better not come together. */
const isTurning = () => !!document.querySelector('.turning-paper')

async function take(subject: Subject, isWanted: () => boolean) {
  const name = nameOf(subject)
  if (taken.has(name)) return taken.get(name)
  if (isLeftOut('photo')) return
  while (await prepareLibrary()) {
    // Whatever moves on the screen would stop for it, and for many in a row.
    await pause(30)
    if (!isWanted()) return
    const library = readyLibrary()
    if (!library || library.busy || isTurning()) continue
    heavy('photo')
    const photo = library.photo(subject)
    // A device can lose its graphics at any moment, and then it is blank.
    if (!readyLibrary()) continue
    // Not `toBlob`: on Android that waits for seconds once nothing moves.
    const url = photo.toDataURL('image/jpeg', 0.92)
    taken.set(name, url)
    return url
  }
}

/**
 * Takes a photo, or finds the one that was taken. None if nothing can be drawn, or
 * if its page was turned before its turn came.
 */
export function takePhoto(subject: Subject, isWanted = () => true) {
  const photo = last.then(() => take(subject, isWanted)).catch(() => undefined)
  last = photo
  return photo
}

/** Gets a whole page ready before anyone opens it. */
export function takePhotos(page: AlbumPage, stone: Stone) {
  for (const subject of subjectsOn(page, stone)) void takePhoto(subject)
}
