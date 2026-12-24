import { pair } from '../changes'
import { holds, isLike, shareAWord } from '../likeness'
import { bodyOf, hasWords, linesOf, type Line } from '../lines'

/** A line as it was, and what became of it on either side. */
export type Row = { was?: Line; mine?: Line; theirs?: Line }

/** Who wrote the two pages. Without this, both can be by the same person. */
export type Writers = { mine: string; theirs: string }

/** The name that a merge has put before a line is not part of its words. */
function read({ kind, text }: Line, writers?: Writers) {
  const name = writers
    ? [writers.mine, writers.theirs].find((n) => text.startsWith(n + ': '))
    : undefined
  return name === undefined
    ? { kind, name: '', words: text }
    : { kind, name: name + ': ', words: text.slice(name.length + 2) }
}

/** Lines that were not there before. One that both of them wrote is one line. */
function newRows(mine: Line[], theirs: Line[]): Row[] {
  if (!mine.length) return theirs.map((line) => ({ theirs: line }))
  const rows: Row[] = []
  let next = 0
  pair(mine, theirs).forEach((place, i) => {
    if (mine[i].text === theirs[place]?.text) {
      for (const line of theirs.slice(next, place)) rows.push({ theirs: line })
      rows.push({ mine: mine[i], theirs: theirs[place] })
      next = place + 1
    } else rows.push({ mine: mine[i] })
  })
  for (const line of theirs.slice(next)) rows.push({ theirs: line })
  return rows
}

/** Where the new lines from here on end that the other one wrote as well. */
function sharedEnd(
  lines: Line[],
  from: number,
  places: Set<number>,
  others: Line[],
): number {
  let end = from
  if (others.length)
    for (let i = from; i < lines.length && !places.has(i); i++)
      if (others.some(({ text }) => text === lines[i].text)) end = i + 1
  return end
}

/** Whether one of them has all the words of the other. */
function fit(a: Line, b: Line, writers?: Writers): boolean {
  const [one, other] = [read(a, writers).words, read(b, writers).words]
  return holds(one, other) || holds(other, one)
}

/** A page as it was, and the two that came of it, with each line beside itself. */
export function sideBySide(
  was: Line[],
  mine: Line[],
  theirs: Line[],
  writers?: Writers,
): Row[] {
  const [inMine, inTheirs] = [pair(was, mine), pair(was, theirs)]
  // A merge can have made two of a line that both had changed. If the first one does
  // not fit what the other side has, the next one is the one to go on with.
  function goOn(i: number, places: number[], lines: Line[], other?: Line) {
    const [first, next] = [lines[places[i]], lines[places[i] + 1]]
    if (!first || !next || !other) return
    const isClash = first.text !== was[i].text && other.text !== was[i].text
    if (!isClash || fit(first, other, writers)) return
    const isIt = fit(next, other, writers) && isLike(was[i], next)
    if (isIt && !places.includes(places[i] + 1)) places[i]++
  }
  was.forEach((_, i) => {
    goOn(i, inMine, mine, theirs[inTheirs[i]])
    goOn(i, inTheirs, theirs, mine[inMine[i]])
  })
  const [myPlaces, theirPlaces] = [new Set(inMine), new Set(inTheirs)]
  const rows: Row[] = []
  let [m, t] = [0, 0]
  function upTo(mEnd: number, tEnd: number) {
    rows.push(...newRows(mine.slice(m, mEnd), theirs.slice(t, tEnd)))
    ;[m, t] = [mEnd, tEnd]
  }
  was.forEach((line, i) => {
    const [inM, inT] = [inMine[i], inTheirs[i]]
    if (inM >= 0 && inT >= 0) upTo(inM, inT)
    // Where one has rubbed the line out, only what both wrote surely comes before it.
    else if (inM >= 0)
      upTo(inM, sharedEnd(theirs, t, theirPlaces, mine.slice(m, inM)))
    else if (inT >= 0)
      upTo(sharedEnd(mine, m, myPlaces, theirs.slice(t, inT)), inT)
    rows.push({ was: line, mine: mine[inM], theirs: theirs[inT] })
    if (inM >= 0) m = inM + 1
    if (inT >= 0) t = inT + 1
  })
  upTo(mine.length, theirs.length)
  return rows
}

/**
 * Two lines that a merge had made of one, and each person has rubbed out another one
 * of them to put that right. Nobody meant both to go.
 */
function areTwins(a: Row, b: Row, writers?: Writers): boolean {
  if (!a.was || !b.was || !a.mine === !a.theirs) return false
  if (!a.mine === !b.mine || !a.theirs === !b.theirs) return false
  const [one, other] = [read(a.was, writers).name, read(b.was, writers).name]
  return !!one && !!other && one !== other && shareAWord(a.was, b.was)
}

/** What stays of a line, which is two of them if both gave it other words. */
function settle(row: Row, isTwin: boolean, writers?: Writers): Line[] {
  const { was, mine, theirs } = row
  if (!was) return [theirs?.kind === 'ticked' ? theirs : (mine ?? theirs!)]
  const before = read(was, writers)
  if (!mine || !theirs) {
    // Rubbed out by one of them. It stays if the other gave it new words.
    const left = mine ?? theirs
    if (!left || !hasWords(left)) return []
    const { kind, name, words } = read(left, writers)
    if (isTwin) return [{ kind, text: (name || before.name) + words }]
    return words.trim() !== before.words.trim() ? [left] : []
  }

  const [m, t] = [read(mine, writers), read(theirs, writers)]
  const newer = <K extends keyof typeof m>(part: K) =>
    m[part] === before[part] ? t[part] : m[part]
  const kind = newer('kind')
  const one = (words: string) => [{ kind, text: newer('name') + words }]
  if (m.words === before.words || t.words === before.words)
    return one(newer('words'))
  if (holds(t.words, m.words)) return one(t.words)
  if (holds(m.words, t.words)) return one(m.words)
  const by = (writer?: string) => (writer ? writer + ': ' : '')
  return [
    { kind, text: (m.name || by(writers?.mine)) + m.words },
    { kind, text: (t.name || by(writers?.theirs)) + t.words },
  ]
}

/** Puts together, line by line, what two people did to the same page. */
export function merge(
  was: string,
  mine: string,
  theirs: string,
  writers?: Writers,
): string {
  if (mine === was || mine === theirs) return theirs
  if (theirs === was) return mine
  const [before, one, other] = [was, mine, theirs].map(linesOf)
  const rows = sideBySide(before, one, other, writers)
  const twins = new Set<Row>()
  rows
    .filter((row) => row.was)
    .forEach((row, i, lines) => {
      const next = lines[i + 1]
      if (next && areTwins(row, next, writers)) twins.add(row).add(next)
    })
  return bodyOf(rows.flatMap((row) => settle(row, twins.has(row), writers)))
}
