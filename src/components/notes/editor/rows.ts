import { changesBetween } from '../../../lib/notes/changes'
import {
  bodyOf,
  hasWords,
  isTick,
  linesOf,
  ticksIn,
  type Line,
} from '../../../lib/notes/lines'
import { isNamed } from '../../../lib/notes/names'

/** The lines up to the last one with words. */
export const written = (lines: Line[]) =>
  lines.slice(0, lines.findLastIndex(hasWords) + 1)

/** The empty line that waits after these, as the last one of the same list. */
export function waitingAfter(lines: Line[]): Line {
  const last = lines.at(-1)
  return { kind: last && isTick(last) ? 'open' : 'plain', text: '' }
}

/** A page as it is drawn, with the line that waits at its end. */
export function pageOf(body: string): Line[] {
  const lines = written(linesOf(body))
  return [...lines, waitingAfter(lines)]
}

/** A page with this written on the line that waits, and on new ones after it. */
export function writtenOn(body: string, typed: string) {
  const lines = pageOf(body)
  const { kind } = lines.pop()!
  return bodyOf([
    ...lines,
    ...typed.split('\n').map((text) => ({ kind, text })),
  ])
}

/** What someone else did to a page. */
export type Marks = {
  /** Places of lines that are new or were changed. */
  marked: number[]
  /** Lines that were rubbed out, and the place that each stood before. */
  gone: { line: Line; before: number }[]
}

export function marksBetween(was: string, now: string): Marks {
  const { added, changed, gone } = changesBetween(was, now)
  return { marked: [...added, ...changed], gone }
}

/** What is left to tick. A box without words doesn't count. */
export function countOf(lines: Line[]) {
  const ticks = ticksIn(lines)
  if (!ticks.length) return
  const left = ticks.filter(({ kind }) => kind === 'open').length
  return left ? `${left} left` : 'All ticked'
}

export type Row = {
  line: Line
  /** Its place, or for a line that was rubbed out, of the one it stood before. */
  place: number
  gone: boolean
  /** What is drawn around the words. See lines.css. */
  look: Partial<
    Record<
      'data-name' | 'data-count' | 'data-hint' | 'data-news' | 'data-by',
      string
    >
  >
}

/**
 * All that is drawn on a page, from the top down. The last line is the one that
 * waits. It only counts as something under the first one once the pen is there.
 */
export function rowsOf(
  lines: Line[],
  { marked, gone, by }: Marks & { by?: string },
  penAtEnd: boolean,
): Row[] {
  const rows = lines.flatMap((line, place): Row[] => [
    ...gone
      .filter(({ before }) => before === place)
      .map(({ line }) => ({
        line,
        place,
        gone: true,
        look: { 'data-news': 'on' },
      })),
    {
      line,
      place,
      gone: false,
      look: marked.includes(place) ? { 'data-news': 'on' } : {},
    },
  ])
  // Lines that stand together have one stroke beside them, and one name after it.
  rows.forEach(({ look }, i) => {
    if (!look['data-news'] || rows[i + 1]?.look['data-news']) return
    look['data-news'] = 'last'
    if (by) look['data-by'] = by
  })

  const first = rows.find((row) => !row.gone)!.look
  const under = penAtEnd ? lines : lines.slice(0, -1)
  if (under.length && isNamed(under)) first['data-name'] = 'true'
  const count = countOf(lines)
  if (count) first['data-count'] = count

  const { line, look } = rows.at(-1)!
  if (!line.text)
    look['data-hint'] = isTick(line)
      ? 'Add to the list'
      : lines.length > 1
        ? 'Write more'
        : 'Write a new note'
  return rows
}
