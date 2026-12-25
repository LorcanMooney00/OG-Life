import {
  subjectsOn,
  type AlbumPage,
  type Subject,
} from '../../lib/bricks/album'
import type { Stone } from '../../lib/bricks/stones'
import { prepareLibrary, readyLibrary } from '../../scene/library'

/** What was taken since the app was opened, by what is on it. */
const taken = new Map<string, string>()
const nameOf = (subject: Subject) => JSON.stringify(subject)
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

export const photoOf = (subject: Subject) => taken.get(nameOf(subject))

/** One after the other, as each of them holds up the page for a moment. */
let last: Promise<unknown> = Promise.resolve()

async function take(subject: Subject) {
  const name = nameOf(subject)
  if (taken.has(name)) return taken.get(name)
  await prepareLibrary()
  // Whatever moves on the screen would stop for it.
  while (readyLibrary()?.busy) await pause(80)
  const photo = readyLibrary()?.photo(subject)
  if (!photo) return
  const file = await new Promise<Blob | null>((done) =>
    photo.toBlob(done, 'image/jpeg', 0.92),
  )
  if (!file) return
  const url = URL.createObjectURL(file)
  taken.set(name, url)
  return url
}

/** Takes a photo, or finds the one that was taken. None if nothing can be drawn. */
export function takePhoto(subject: Subject) {
  const photo = last.then(() => take(subject)).catch(() => undefined)
  last = photo
  return photo
}

/** Gets a whole page ready before anyone opens it. */
export function takePhotos(page: AlbumPage, stone: Stone) {
  for (const subject of subjectsOn(page, stone)) void takePhoto(subject)
}
