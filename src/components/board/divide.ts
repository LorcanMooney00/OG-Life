/** A line, a heading or anything else on the board that stays in one piece. */
export type Row = {
  /** Where it begins and ends when all of its area is written in one column. */
  top: number
  bottom: number
  /** What begins with it: a section, a part of one with a heading of its own, or
   * nothing but the row. */
  begins: 'section' | 'part' | 'row'
  /** A heading is never the last thing in a column. */
  isHeading: boolean
  /** So much room is left over it if a column begins with it, for a list to go on
   * right beside its first line. */
  lead?: number
}

/** What it costs to go on in the next column there. One column more costs more than
 * anything but a heading that is left alone. */
const BREAK = { section: 0, part: 250, row: 600 }
const LONELY = 350
const SMALL = 700
/** For a column with nothing in it. A list is rather broken than that half of a column
 * stays empty while it goes on beside that. */
const EMPTY = 1200
/** For each line that there was still room for where a list is broken. More than it can
 * save to have that line in the next column. */
const EARLY = 200
const COLUMN = 10_000
const ALONE = 5_000_000
const TOO_TALL = 1_000_000

/** How tall a column is that has the rows from one up to another. */
export const tallOf = (rows: Row[], from: number, next: number) =>
  from < next
    ? rows[next - 1].bottom - rows[from].top + ((from && rows[from].lead) || 0)
    : 0

/** One list under another, with so much room between them, as in one column. */
export function under<Of extends Row>(over: Of[], rows: Of[], apart: number) {
  if (!over.length || !rows.length) return [...over, ...rows]
  const down = over[over.length - 1].bottom + apart - rows[0].top
  return [
    ...over,
    ...rows.map((row): Of => ({
      ...{ ...row, top: row.top + down, bottom: row.bottom + down },
    })),
  ]
}

/**
 * Divides an area into columns that are no taller than there is room for: as few as
 * can be, each of them full before the next one begins, and rather between two sections
 * than in the middle of a list. Returns the row that each of them begins with.
 */
export function divide(rows: Row[], room: number): number[] {
  /** The best way to go on from each row: what it costs, and where the next begins. */
  const best = [{ costs: 0, next: rows.length }]
  const from = (i: number) => best[rows.length - i]
  for (let i = rows.length - 1; i >= 0; i--) {
    let found = { costs: Infinity, next: rows.length }
    for (let next = i + 1; next <= rows.length; next++) {
      const tall = tallOf(rows, i, next)
      const isOnly = next === i + 1
      if (tall > room && !isOnly) break
      let costs = COLUMN + from(next).costs
      if (tall > room) costs += TOO_TALL
      // Hardly anything, for a column of its own.
      if (isOnly && tall < room / 4) costs += SMALL
      if (next < rows.length) {
        const { begins, top, bottom } = rows[next]
        const left = Math.max(0, room - tall)
        const isList = begins === 'row'
        costs += BREAK[begins]
        costs += isList
          ? EARLY * Math.floor(left / (bottom - top))
          : (EMPTY * left) / room
        if (rows[next - 1].isHeading) costs += ALONE
        else if (isList) {
          // One line of a list by itself, here or there, looks lost.
          if (isOnly || rows[next - 2].isHeading) costs += LONELY
          if ((rows[next + 1]?.begins ?? 'section') !== 'row') costs += LONELY
        }
      }
      if (costs < found.costs) found = { costs, next }
    }
    best.push(found)
  }
  const starts = []
  for (let i = 0; i < rows.length; i = from(i).next) starts.push(i)
  return starts
}

/**
 * How far down the writing goes, at the least and at the most, so that these rows go on
 * below each other before they go on beside, up to `furthest`. Everything else on the
 * board has as much room then.
 */
export function roomFor(
  rows: Row[],
  [least, most, furthest]: [least: number, most: number, furthest: number],
) {
  const tall = rows.length && tallOf(rows, 0, rows.length)
  const from = Math.max(least, Math.min(tall, furthest))
  return [from, Math.max(most, from)]
}

/**
 * How tall the writing on the board is: as little as `least`, unless there are fewer
 * columns if it goes on a bit further down, up to `most`.
 */
export function tallnessOf(areas: Row[][], least: number, most: number) {
  const countAt = (room: number) =>
    areas.reduce((sum, rows) => sum + divide(rows, room).length, 0)
  // Only whole pixels, or what is looked for between two of them is never found.
  let [low, high] = [least, Math.floor(most)]
  const fewest = countAt(high)
  if (countAt(low) === fewest) return low
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (countAt(middle) === fewest) high = middle
    else low = middle
  }
  return high
}

/**
 * The same columns as before for whoever is there, and as many, also if nothing is left
 * in one of them. `was` has the column that each row was in. What is new, or has come from
 * further up or down, is in the one of the row before it.
 */
export function keepColumns(was: (number | undefined)[], count: number) {
  /** For each column, the most rows down to there that are still in order. */
  const runs: number[][] = Array.from({ length: count }, () => [])
  const longest = (nth: number) =>
    runs.slice(0, nth + 1).reduce((a, b) => (b.length > a.length ? b : a), [])
  for (const [i, nth = count] of was.entries())
    if (nth < count) runs[nth] = [...longest(nth), i]
  const known = longest(count)
  return runs.map(
    (_, nth) => nth && (known.find((i) => was[i]! >= nth) ?? was.length),
  )
}
