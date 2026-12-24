import { changesBetween } from '../changes'
import { bodyOf, linesOf, LONGEST, wordsIn } from '../lines'
import { merge } from './merge'

/** Fewer letters than this are a slip of the finger. */
const SLIP = 3

/** Whether this is the page with a piece taken out of it, and nothing put in. */
function isCut(now: string, was: string): boolean {
  let start = 0
  while (start < now.length && now[start] === was[start]) start++
  return now.length < was.length && was.endsWith(now.slice(start))
}

/** The page as it is now, with the lines that have gone from it in their places. */
function withGone(was: string, now: string): string {
  const lines = linesOf(now)
  for (const { line, before } of changesBetween(was, now).gone.reverse())
    lines.splice(before, 0, line)
  return bodyOf(lines)
}

/**
 * Follows a page while it is open, to know what to tear it out with if it ends up bare:
 * with every line that was rubbed out here in that time. Nobody can tell which of them
 * went by mistake. One too many is seen, and one that is missing is not.
 */
export function keepFullest(body: string) {
  let full = body
  /** The page as it is now, and as it was before letters were last taken away. */
  let [last, before] = [body, body]
  return {
    get: () => full.slice(0, LONGEST),
    /** Someone wrote here, or rubbed something out. */
    write(was: string, now: string) {
      // What the other one did to it in the meantime is done here as well.
      if (was !== last) {
        full = merge(last, full, was)
        before = was
      }
      last = now
      if (isCut(now, was) || wordsIn(now).length < SLIP) return
      // What went before and is there again after an undo is not to be there twice.
      const all = new Set(full.split('\n'))
      const isBack =
        full !== before && now.split('\n').every((line) => all.has(line))
      if (!isBack) full = merge(before, full, withGone(before, now))
      before = now
    },
  }
}
