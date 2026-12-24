import { parseYmd, toYmd } from './date'
import { newGoal, pageOf, rhythms, type Goal, type Rhythm } from './goals'
import { createId } from './id'

/** How the Personal book, which was here before, kept its goals on this device. */
type OldList = {
  goals: {
    id: string
    text: string
    start: string
    repeat: Rhythm
    until?: string
    done: string[]
    skipped: string[]
  }[]
  /** The ids on a page, once they had been moved about there. */
  order: Record<string, string[]>
}

const refusal = (userId: string) => 'og:personal-left:' + userId

const isDay = (ymd: unknown): ymd is string =>
  typeof ymd === 'string' && toYmd(parseYmd(ymd)) === ymd
const days = (list: unknown) => (Array.isArray(list) ? list.filter(isDay) : [])

/** The database takes 240 letters, so anything longer becomes two goals or more. */
const titles = (text: unknown) =>
  String(text ?? '').match(/\S(?:.{0,238}\S)?(?!\S)|\S{240}/gsu) ?? []

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i

/** One order for them all, in which the latest page counts most. */
function inOneOrder({ goals, order }: OldList) {
  const ids = goals.map(({ id }) => id)
  for (const page of Object.keys(order).sort()) {
    const moved = order[page].filter((id) => ids.includes(id))
    const places = moved.map((id) => ids.indexOf(id)).sort((a, b) => a - b)
    places.forEach((place, i) => (ids[place] = moved[i]))
  }
  return ids
}

function goalsFrom(list: OldList, kind: 'day' | 'week', creator: string) {
  const ids = inOneOrder(list)
  return list.goals.flatMap((old) =>
    titles(old.text).map((title, i) =>
      newGoal({
        id: !i && uuid.test(old.id) ? old.id : createId(),
        title,
        creator,
        kind,
        start: pageOf(
          kind,
          isDay(old.start) ? parseYmd(old.start) : new Date(),
        ),
        repeat: old.repeat in rhythms ? old.repeat : 'once',
        until: isDay(old.until) ? old.until : null,
        position: ids.indexOf(old.id) * 1000 + i,
        done: days(old.done),
        skipped: days(old.skipped),
      }),
    ),
  )
}

/** What is in this device's old Personal book, as goals for its writer only. */
export function oldPages(userId: string): Goal[] {
  try {
    if (localStorage.getItem(refusal(userId))) return []
    const book = localStorage.getItem('og:personal:' + userId)
    // The weeks came later, and are missing from the oldest books.
    const { week = { goals: [], order: {} }, ...day } = JSON.parse(book ?? '')
    return [
      ...goalsFrom(day, 'day', userId),
      ...goalsFrom(week, 'week', userId),
    ]
  } catch {
    // There is no such book, or it can't be read.
    return []
  }
}

/** They stay where they are, and are not offered again. */
export function leaveOldPages(userId: string) {
  try {
    localStorage.setItem(refusal(userId), '1')
  } catch {
    /* There is no room to remember it, so it will be asked again. */
  }
}
