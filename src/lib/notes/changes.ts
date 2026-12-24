import { isLike } from './likeness'
import { hasWords, linesOf, type Line } from './lines'

/** More than this to compare would keep a phone busy for too long. */
const MOST = 4_000_000

/**
 * For each line of a page as it was, its place in the page as it is now, or -1 when
 * it is gone. The pairs are in order, so a line that was moved is gone here and new
 * there. A line whose words were changed is still the same line.
 */
export function pair(was: Line[], now: Line[]): number[] {
  const places = was.map(() => -1)
  // Numbers are quicker to compare than words.
  const numbers = new Map<string, number>()
  const [a, b] = [was, now].map((lines) =>
    lines.map(({ text }) => {
      if (!numbers.has(text)) numbers.set(text, numbers.size)
      return numbers.get(text)!
    }),
  )

  // Most of a page is as it was. Only what lies between needs a closer look.
  let top = 0
  while (top < Math.min(a.length, b.length) && a[top] === b[top])
    places[top] = top++
  let [aEnd, bEnd] = [a.length, b.length]
  while (aEnd > top && bEnd > top && a[aEnd - 1] === b[bEnd - 1])
    places[--aEnd] = --bEnd

  // The most that can stay in place, from each point on. Empty lines hardly count.
  const width = bEnd - top + 1
  const size = (aEnd - top + 1) * width
  if (size <= MOST) {
    const best = new Uint32Array(size)
    for (let i = aEnd - 1; i >= top; i--) {
      const worth = hasWords(was[i]) ? 1000 : 1
      // Where this line and the next one start in the table.
      const here = (i - top) * width - top
      const next = here + width
      for (let j = bEnd - 1; j >= top; j--)
        best[here + j] =
          a[i] === b[j]
            ? best[next + j + 1] + worth
            : Math.max(best[next + j], best[here + j + 1])
    }
    let [i, j] = [top, top]
    while (i < aEnd && j < bEnd) {
      const here = (i - top) * width - top
      if (a[i] === b[j]) places[i++] = j++
      else if (best[here + width + j] >= best[here + j + 1]) i++
      else j++
    }
  }

  // Between those, what is left on both sides can be one line with other words.
  let from = top
  for (let i = top; i < aEnd; i++) {
    if (places[i] < 0 && hasWords(was[i])) {
      const next = places.slice(i, aEnd).find((place) => place >= 0) ?? bEnd
      let j = from
      while (j < next && !(hasWords(now[j]) && isLike(was[i], now[j]))) j++
      if (j < next) places[i] = j
    }
    if (places[i] >= 0) from = places[i] + 1
  }
  return places
}

export type Changes = {
  /** Places of lines in the page as it is now. */
  added: number[]
  changed: number[]
  /** Lines that were rubbed out, and the place in the page now that each stood before. */
  gone: { line: Line; before: number }[]
}

/** Leaves out what is among the others as well, as often as it is there. */
function without(lines: Line[], others: Line[]): Set<Line> {
  const left = new Map<string, number>()
  const count = ({ text }: Line, by: number) => {
    const before = left.get(text.trim()) ?? 0
    left.set(text.trim(), before + by)
    return before
  }
  for (const line of others) count(line, 1)
  return new Set(lines.filter((line) => count(line, -1) <= 0))
}

/** What was done to the words of a page. Ticking a box or moving a line is not told. */
export function changesBetween(was: string, now: string): Changes {
  const before = linesOf(was)
  const after = linesOf(now)
  const places = pair(before, after)
  const kept = new Set(places)
  const missing = before.filter((line, i) => places[i] < 0 && hasWords(line))
  const fresh = after.filter((line, i) => !kept.has(i) && hasWords(line))
  // One that is gone here and new there was moved.
  const [added, rubbedOut] = [without(fresh, missing), without(missing, fresh)]
  let place = 0
  const gone: Changes['gone'] = []
  before.forEach((line, i) => {
    if (places[i] >= 0) place = places[i] + 1
    else if (rubbedOut.has(line)) gone.push({ line, before: place })
  })
  return {
    added: after.flatMap((line, i) => (added.has(line) ? [i] : [])),
    changed: before.flatMap((line, i) =>
      places[i] >= 0 && line.text.trim() !== after[places[i]].text.trim()
        ? [places[i]]
        : [],
    ),
    gone,
  }
}
