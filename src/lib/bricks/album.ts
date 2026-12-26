import { mondayOf } from '../calendarGrid'
import { addDays, parseYmd, toYmd } from '../date'
import { pageOf, turn, type Goal } from '../goals'
import { monthOver, weekOver, type Picture, type Week } from './pictures'
import type { Stone } from './stones'
import type { StoneOf } from './tasks'

/** A page of the album: the pictures of one month that are finished. */
export type AlbumPage = {
  /** The first day of the month. */
  month: string
  /** The weeks that begin in it, the newest first. */
  weeks: Week[]
  /** The picture that only the reader sees. */
  own?: Picture
}
/** What a photo is taken of: a week, or one's own picture in one's own stone. */
export type Subject = { week: Week } | { own: Picture; stone: Stone }
/** A picture as it was put in for good. */
export type Kept =
  | { kind: 'week'; page: string; picture: Week }
  | { kind: 'month'; page: string; picture: Picture }

/** Further back than this, goals that came once are no longer loaded. */
const WEEKS = 51
/** What somebody forgot to tick can still be ticked for so many days. */
const OPEN = 7

/** There is one of these at most. */
export const nameOf = ({ kind, page }: Pick<Kept, 'kind' | 'page'>) =>
  kind + page

/** Every picture that is finished, as the goals have it now, but for those in `kept`. */
function finished(
  goals: Goal[],
  today: Date,
  stoneOf: StoneOf,
  kept: Pick<Kept, 'kind' | 'page'>[],
) {
  const has = new Set(kept.map(nameOf))
  const first = goals.reduce(
    (day, { start }) => (start && start < day ? start : day),
    toYmd(today),
  )
  const found: (Kept & { over: Date })[] = []
  const monday = mondayOf(today)
  const months = new Set<string>()
  for (let i = 0; i <= WEEKS; i++) {
    const day = addDays(monday, -7 * i)
    const over = addDays(day, 7)
    if (toYmd(over) <= first) break
    const page = toYmd(day)
    for (const at of [day, addDays(day, 6)]) months.add(pageOf('month', at))
    if (over > today || has.has('week' + page)) continue
    const picture = weekOver(goals, day, stoneOf)
    found.push({ kind: 'week', page, picture, over })
  }
  for (const page of months) {
    const day = parseYmd(page)
    const over = turn('month', day)
    if (over > today || day < addDays(monday, -7 * WEEKS)) continue
    if (has.has('month' + page)) continue
    const picture = monthOver(goals, day, stoneOf)
    found.push({ kind: 'month', page, picture, over })
  }
  // There is nothing to look at where nothing was built.
  return found.filter(({ picture }) =>
    'lake' in picture
      ? picture.lake.earned + picture.lanterns.earned
      : picture.earned,
  )
}

/** The pages of the album, the oldest first. What was kept stays as it was. */
export function albumOf(
  goals: Goal[],
  today: Date,
  stoneOf: StoneOf,
  kept: Kept[] = [],
): AlbumPage[] {
  const all = [...finished(goals, today, stoneOf, kept), ...kept]
  all.sort((a, b) => b.page.localeCompare(a.page))
  const pages = new Map<string, AlbumPage>()
  for (const one of all) {
    const month = pageOf('month', parseYmd(one.page))
    const page = pages.get(month) ?? { month, weeks: [] }
    if (one.kind === 'week') page.weeks.push(one.picture)
    else page.own = one.picture
    pages.set(month, page)
  }
  return [...pages.values()].sort((a, b) => a.month.localeCompare(b.month))
}

/** From when on nothing of it can be ticked. A month has the weeks that begin in it. */
const closed = (over: Date) => addDays(mondayOf(addDays(over, -1)), 7 + OPEN)

/** What has been finished for long enough to be put in for good. */
export function toKeep(
  goals: Goal[],
  today: Date,
  stoneOf: StoneOf,
  kept: Pick<Kept, 'kind' | 'page'>[],
): Kept[] {
  return finished(goals, today, stoneOf, kept)
    .filter(({ over }) => closed(over) <= today)
    .map(({ kind, page, picture }) => {
      // Of one's own only how far it got is ever drawn, and a month can have more
      // parts than there is room for.
      const kept =
        'lake' in picture ? picture : { ...picture, parts: [], stones: [] }
      return { kind, page, picture: kept } as Kept
    })
}

/** The photo on the cover: the last week that is over, if there is one yet. */
export function latestOf(pages: AlbumPage[]): Subject | undefined {
  const last = pages.findLast(({ weeks }) => weeks.length)
  return last && { week: last.weeks[0] }
}

/** All that is on one page: its weeks, and one's own picture at the end. */
export const subjectsOn = (
  { weeks, own }: AlbumPage,
  stone: Stone,
): Subject[] => [
  ...weeks.map((week) => ({ week })),
  ...(own ? [{ own, stone }] : []),
]
