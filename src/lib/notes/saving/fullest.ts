import { changesBetween } from '../changes'
import { bodyOf, linesOf, LONGEST, wordsIn } from '../lines'
import { merge } from './merge'

/** Fewer letters than this are a slip of the finger. */
const SLIP = 3

/** Whether nothing was put into the page. A piece can have been taken out of it. */
function isCut(now: string, was: string): boolean {
  let start = 0
  while (start < now.length && now[start] === was[start]) start++
  return now.length <= was.length && was.endsWith(now.slice(start))
}

/** The page as it is now, with the lines that have gone from it in their places. */
function withGone(was: string, now: string): string {
  const { added, gone } = changesBetween(was, now)
  const lines = linesOf(now)
  /** One that was only begun has become this, as when a phone offers the whole word. */
  const isBegun = (words: string, place: number) =>
    added.includes(place) && lines[place].text.startsWith(words)
  const missing = gone.filter(({ line, before }) => !isBegun(line.text, before))
  for (const { line, before } of missing.reverse())
    lines.splice(before, 0, line)
  return bodyOf(lines)
}

/**
 * Follows a page while it is open, to know what to tear it out with if it ends up bare:
 * with the lines that went from it in that time, whoever took them away. Nobody can tell
 * which of them went by mistake. One too many is seen, and one that is missing is not.
 */
export function keepFullest(body: string) {
  let full = body
  /** The page as it is now, and as it was before letters were last taken away. */
  let [last, before] = [body, body]
  return {
    get: () => full.slice(0, LONGEST),
    /** The page is like this now. */
    see(now: string) {
      const isLess = isCut(now, last)
      last = now
      if (isLess || wordsIn(now).length < SLIP) return
      // What went before and is there again after an undo is not to be there twice.
      const all = new Set(full.split('\n'))
      const isBack =
        full !== before && now.split('\n').every((line) => all.has(line))
      if (!isBack) full = merge(before, full, withGone(before, now))
      before = now
    },
  }
}
