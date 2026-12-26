import { painted } from '../../lib/pause'
import { unpackStill } from './stillPictures'

/** Nothing waits any longer than that for a picture, in ms. */
const LONGEST = 1000

/**
 * Waits until one can see the room in pictures, if there is one. It comes with the first
 * writing, and whatever holds the page up for long right after that would leave the board
 * without its frame for as long.
 */
export async function stillShown(room: Element | null) {
  if (!room?.matches('[data-hung]') || document.hidden) return
  await Promise.race([
    unpackStill(room),
    new Promise((done) => setTimeout(done, LONGEST)),
  ])
  // The next picture of the page has them, and is there once the one after that begins.
  await painted()
  await painted()
}
