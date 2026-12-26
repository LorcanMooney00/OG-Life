import { painted } from '../../lib/pause'
import { image } from '../../scene/image'

/** Nothing waits any longer than that for a picture, in ms. */
const LONGEST = 1000

/** The files of all the pictures that the room is made of. */
function filesIn(room: Element) {
  const styles = [...room.children].flatMap((part) =>
    [null, '::before', '::after'].map((piece) => getComputedStyle(part, piece)),
  )
  const all = styles.map((one) => one.backgroundImage + one.borderImageSource)
  const files = all.join().matchAll(/url\("(.+?)"\)/g)
  return new Set(Array.from(files, ([, file]) => file))
}

/**
 * Waits until one can see the room in pictures, if there is one. It comes with the first
 * writing, and whatever holds the page up for long right after that would leave the board
 * without its frame for as long.
 */
export async function stillShown(room: Element | null) {
  if (!room?.matches('[data-hung]') || document.hidden) return
  const files = [...filesIn(room)]
  await Promise.race([
    Promise.allSettled(files.map((file) => image(file))),
    new Promise((done) => setTimeout(done, LONGEST)),
  ])
  // The next picture of the page has them, and is there once the one after that begins.
  await painted()
  await painted()
}
