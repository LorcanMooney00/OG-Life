import { wordsIn } from './lines'

/** Fewer letters than this are a slip of the finger, and nothing new. */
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
 * new, it is the page as it is then.
 */
export function fullest(full: string, now: string): string {
  const left = wordsIn(now)
  const isSlip = left.length < SLIP
  if (!isSlip && now.length >= full.length) return now
  const all = wordsIn(full)
  return left !== all && (isSlip || isLeftOf(left, all)) ? full : now
}
