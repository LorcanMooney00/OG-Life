import { wordsIn } from './lines'

/** Fewer letters than this are a slip of the finger on a new page. */
const SLIP = 3

/** Whether this is all that, with letters taken out and nothing put in. */
function isLeftOf(left: string, all: string) {
  let found = 0
  for (let i = 0; i < all.length && found < left.length; i++)
    if (all[i] === left[found]) found++
  return found === left.length
}

/**
 * What to tear a page out with that ends up bare: the page as it was before it was
 * rubbed out, line by line or all at once. As soon as either person writes something
 * new, it is the page as it is then. That takes half as much as there was, or one word
 * written over a whole page by mistake would be all that is left of it.
 */
export function fullest(full: string, now: string): string {
  const left = wordsIn(now)
  if (left.length >= SLIP && now.length >= full.length) return now
  const all = wordsIn(full)
  if (left === all) return now
  const isNew = left.length >= Math.max(SLIP, all.length / 2)
  return isNew && !isLeftOf(left, all) ? now : full
}
