import { hasWords, linesOf, type Line } from './lines'

/** Whether one is likely the other after a word in it was changed. */
function isLike(a: string, b: string) {
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  if (short.length > 3 && long.includes(short)) return true
  let start = 0
  while (start < short.length && short[start] === long[start]) start++
  let end = 0
  while (end < short.length - start && short.at(-1 - end) === long.at(-1 - end))
    end++
  return (start + end) * 2 >= long.length
}

/**
 * For each line of a page as it was, its place in the page as it is now, or -1 when
 * it is gone. The pairs are in order, so a line that was moved is gone here and new
 * there. A line whose words were changed is still the same line.
 */
export function pair(was: Line[], now: Line[]): number[] {
  const same = (i: number, j: number) => was[i].text === now[j].text
  // The most that can stay in place, from each point on. Empty lines hardly count.
  const best = Array.from({ length: was.length + 1 }, () =>
    new Array<number>(now.length + 1).fill(0),
  )
  for (let i = was.length - 1; i >= 0; i--)
    for (let j = now.length - 1; j >= 0; j--)
      best[i][j] = same(i, j)
        ? best[i + 1][j + 1] + (hasWords(was[i]) ? 1 : 0.001)
        : Math.max(best[i + 1][j], best[i][j + 1])

  const places = was.map(() => -1)
  let i = 0
  let j = 0
  while (i < was.length && j < now.length)
    if (same(i, j)) places[i++] = j++
    else if (best[i + 1][j] >= best[i][j + 1]) i++
    else j++

  // Between those, what is left on both sides can be one line with other words.
  let from = 0
  for (let k = 0; k < was.length; k++) {
    if (places[k] >= 0) from = places[k] + 1
    else if (hasWords(was[k])) {
      const next = places.slice(k).find((place) => place >= 0) ?? now.length
      const found = now
        .slice(from, next)
        .findIndex((line) => hasWords(line) && isLike(was[k].text, line.text))
      if (found >= 0) {
        places[k] = from + found
        from = places[k] + 1
      }
    }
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

/** What was done to the words of a page. Ticking a box or moving a line is not told. */
export function changesBetween(was: string, now: string): Changes {
  const before = linesOf(was)
  const after = linesOf(now)
  const places = pair(before, after)
  const kept = new Set(places)
  const texts = (lines: Line[]) => new Set(lines.map(({ text }) => text.trim()))
  const [had, has] = [texts(before), texts(after)]
  let place = 0
  const gone: Changes['gone'] = []
  before.forEach((line, i) => {
    if (places[i] >= 0) place = places[i] + 1
    else if (hasWords(line) && !has.has(line.text.trim()))
      gone.push({ line, before: place })
  })
  return {
    added: after.flatMap((line, i) =>
      kept.has(i) || !hasWords(line) || had.has(line.text.trim()) ? [] : [i],
    ),
    changed: before.flatMap((line, i) =>
      places[i] >= 0 && line.text.trim() !== after[places[i]].text.trim()
        ? [places[i]]
        : [],
    ),
    gone,
  }
}
