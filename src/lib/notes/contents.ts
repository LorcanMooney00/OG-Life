import { toYmd } from '../date'
import { plain } from '../plain'
import { changesBetween } from './changes'
import { hasWords, isTick, linesOf, ticksIn, wordsIn, type Line } from './lines'
import { nameOf } from './names'
import { writtenAt, type News, type Note, type NotesState } from './note'
import { asked, cut, type Cut } from './search'
import { monthOf, sinceThen } from './when'

/** What a person is called here: "You", or their name. */
export type Who = (id: string) => string

/** A page as it is listed. */
export type Row = {
  id: string
  /** Its day of the month. Not at the front, nor once it has been torn out. */
  day?: string
  isToday?: boolean
  /** The same day as the row above it. */
  again?: boolean
  name: Cut
  under?: Cut
  look?: 'news' | 'front' | 'found'
  /** The line to open it at. */
  openAt?: number
  torn?: boolean
}
export type Group = { name: string; atFront?: boolean; rows: Row[] }

/** How many letters fit before a word that has to be in view. */
const ROOM_IN_NAME = 56
const ROOM_UNDER = 34

/** This much of one line is in view, in three rows on the smallest phone. */
const SHOWN = 60
function isShownWhole(body: string) {
  const words = wordsIn(body)
  return !words.includes('\n') && words.length <= SHOWN
}

/** Whether news can be read in full here: how the page is now, and how it was. */
export const isAllTold = ({ body }: Note, { was }: News) =>
  isShownWhole(body) && isShownWhole(was ?? '')

/** Lines in one: a list, with sentences left as they are. */
const inOne = (lines: Line[]) =>
  lines
    .filter(hasWords)
    .map(({ text }) => text.trim())
    .join('\n')
    .replace(/([.!?:])\n/g, '$1 ')
    .replaceAll('\n', ', ')

/** The words after the name. A list without a name has them all in its name. */
function restOf(lines: Line[]) {
  const [first, ...rest] = lines.filter(hasWords)
  return isTick(first) ? [] : rest.filter(({ kind }) => kind !== 'heading')
}

/** What someone else did to a page, in the words that they wrote. */
function told({ was }: News, body: string, by: string) {
  const lines = linesOf(body)
  if (was === undefined) return by + ' wrote here'
  if (was === null) {
    const rest = inOne(restOf(lines))
    return 'New from ' + by + (rest && ': ' + rest)
  }
  const { added, changed, gone } = changesBetween(was, body)
  const words = (places: number[]) => inOne(places.map((i) => lines[i]))
  const crossedOut =
    gone.length && by + ' crossed out: ' + inOne(gone.map(({ line }) => line))
  // That nothing is left of it says more than what stands there now.
  if (crossedOut && gone.length === linesOf(was).filter(hasWords).length)
    return crossedOut
  if (added.length) return by + ' added: ' + words(added)
  if (changed.length) return by + ' changed: ' + words(changed)
  return crossedOut
}

/** What is left to tick, or how the page goes on. */
function goesOn(lines: Line[]) {
  const ticks = ticksIn(lines)
  if (!ticks.length) return inOne(restOf(lines))
  const left = ticks.filter(({ kind }) => kind === 'open')
  if (!left.length) return 'All ticked'
  const isNamed = !isTick(lines.find(hasWords)!)
  return left.length + ' left' + (isNamed ? ': ' + inOne(left) : '')
}

/** People remember when and who as well as what: "sept", "15 dec", "sam". */
function isAbout(note: Note, word: string, who: Who) {
  const date = new Date(writtenAt(note))
  const number = word.replace(/^(\d+)(st|nd|rd|th)$/, '$1')
  return (
    number === String(date.getDate()) ||
    number === String(date.getFullYear()) ||
    plain(monthOf(date, date)).startsWith(word) ||
    Object.keys(note.signed)
      .flatMap((id) => plain(who(id)).split(' '))
      .some((name) => name.startsWith(word))
  )
}

const lastFirst = (a: Note, b: Note) =>
  Date.parse(writtenAt(b)) - Date.parse(writtenAt(a))

/** The page to open the book at, where one is always open. */
export const lastWritten = (notes: Note[]) =>
  notes.filter(({ body }) => wordsIn(body)).sort(lastFirst)[0]?.id

export type Shown = Pick<NotesState, 'notes' | 'torn' | 'news'>

/** The contents of the book, or what is found of them. */
export function contentsPage(
  { notes, torn, news }: Shown,
  who: Who,
  now: Date,
  find = '',
): Group[] {
  const words = asked(find)
  const found = <T extends Note>(pages: T[]) =>
    pages
      .filter(({ body }) => wordsIn(body))
      .filter((note) => {
        const text = plain(wordsIn(note.body))
        return words.every((w) => text.includes(w) || isAbout(note, w, who))
      })
      .sort(lastFirst)

  function rowOf({ id, body }: Note, by?: News): Row {
    const lines = linesOf(body)
    const name = nameOf(lines)
    const inName = plain(name)
    const others = words.filter((word) => !inName.includes(word))
    const place = lines.findIndex(({ text }) =>
      (others.length ? others : words).some((w) => plain(text).includes(w)),
    )
    const row: Row = { id, name: cut(name, words, ROOM_IN_NAME) }
    if (place > 0) row.openAt = place
    const line = others.length && lines[place]?.text.trim()
    if (line)
      return { ...row, look: 'found', under: cut(line, others, ROOM_UNDER) }
    const what = by && told(by, body, who(by.by))
    const under = what || goesOn(lines)
    if (what) row.look = 'news'
    return under ? { ...row, under: [under, '', ''] } : row
  }

  const front: Group = { name: 'Kept at the front', atFront: true, rows: [] }
  const months: Group[] = []
  let last = ''
  for (const note of found(notes)) {
    const row = rowOf(note, news[note.id])
    if (note.front) {
      front.rows.push({ look: 'front', ...row })
      continue
    }
    const date = new Date(writtenAt(note))
    const name = monthOf(date, now)
    if (months.at(-1)?.name !== name) months.push({ name, rows: [] })
    const day = toYmd(date)
    months.at(-1)!.rows.push({
      ...row,
      day: String(date.getDate()),
      isToday: day === toYmd(now),
      again: day === last,
    })
    last = day
  }
  const tornOut: Group = {
    name: 'Torn out',
    rows: (words.length ? found(torn) : []).map((page) => ({
      id: page.id,
      name: cut(nameOf(linesOf(page.body)), words, ROOM_IN_NAME),
      under: [tornBy(page, who, now), '', ''],
      torn: true,
    })),
  }
  return [front, ...months, tornOut].filter(({ rows }) => rows.length)
}

/** The pages that the Overview shows: those with news, then those at the front. Any
 * other stays in the book, as the board is there for everyone in the room to read. */
export function pagesForOverview(shown: Shown, who: Who, now: Date) {
  const groups = contentsPage(shown, who, now)
  const isNew = ({ look }: Row) => look === 'news'
  const front = groups.find(({ atFront }) => atFront)?.rows ?? []
  return [
    ...groups.flatMap(({ rows }) => rows.filter(isNew)),
    ...front.filter((row) => !isNew(row)),
  ]
}

/** "Sam tore it out on 20 Dec". */
export const tornBy = (
  { tornBy, tornAt }: { tornBy: string; tornAt: string },
  who: Who,
  now: Date,
) => `${who(tornBy)} tore it out ${sinceThen(tornAt, now)}`
