import { mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'
import {
  firstDay,
  hasWeekday,
  newGoal,
  pageOf,
  rhythmsOf,
  weekdayOf,
  type Goal,
  type Rhythm,
} from './goals'
import { readRepeat, type Written } from './writtenRepeat'

/** What is written and picked on a line for a new goal, as far as it goes. */
type Draft = {
  text?: string
  choice?: Rhythm
  /** The day of the week that was picked. Monday is 0. */
  weekday?: number
  /** A day in the week that was picked to start in. */
  start?: string
  /** What is for the weeks between, if it comes every other week. */
  other?: string
}

/** The first such day from that date on. Monday is 0. */
export const nextWeekday = (from: Date, weekday: number) =>
  addDays(from, (weekday - from.getDay() + 8) % 7)

const mondayBefore = (ymd: string) => +mondayOf(parseYmd(ymd))
const weeksBetween = (a: string, b: string) =>
  Math.round((mondayBefore(b) - mondayBefore(a)) / (7 * 86_400_000))

/** How often the words on a line say it comes. None for an aim. */
export const readLine = (
  words: string,
  kind: Goal['kind'],
  date: Date,
): Written => (kind === 'aim' ? { title: words } : readRepeat(words, date))

/** What comes too often for the kind of its line is for a shorter time. */
const kindFor = (line: Goal['kind'], repeat: Rhythm) =>
  ([line, 'week'] as const).find((kind) => repeat in rhythmsOf[kind]) ?? 'day'

/**
 * The goal that a line makes on the page of that date. Every other week could
 * start in two weeks, and `otherStart` is the one it doesn't start in.
 */
export function goalFromDraft(
  { text = '', choice, weekday, start: picked }: Draft,
  {
    kind,
    date,
    ...writer
  }: Pick<Goal, 'kind' | 'creator' | 'shared'> & {
    date: Date
  },
): { goal: Goal; otherStart?: string } {
  const words = text.trim()
  const said = readLine(words, kind, date)
  const repeat = choice ?? said.repeat ?? 'once'
  // Picked by hand, "Once" takes the words as they are.
  const { title, start: named }: Written =
    said.repeat && repeat === 'once' ? { title: words } : said
  const itsKind = named ? 'day' : kindFor(kind, repeat)
  const goal = newGoal({
    ...writer,
    title,
    kind: itsKind,
    start: pageOf(itsKind, firstDay(named ?? date, repeat)),
    repeat,
  })
  if (!hasWeekday(goal)) return { goal }

  // The day that was offered counts too, unless the words name another.
  const day = weekday ?? (picked && !named ? weekdayOf(picked) : undefined)
  const soonest = day === undefined ? goal.start : toYmd(nextWeekday(date, day))
  if (repeat === 'weekly') return { goal: { ...goal, start: soonest } }
  const weekAfter = toYmd(addDays(parseYmd(soonest), 7))
  // Counted from the week that was picked, as that may be over by now.
  return picked && weeksBetween(picked, soonest) % 2
    ? { goal: { ...goal, start: weekAfter }, otherStart: soonest }
    : { goal: { ...goal, start: soonest }, otherStart: weekAfter }
}

/**
 * The goal and what it takes turns with, if there is anything for the weeks
 * between. The one that comes first is first.
 */
export function withOther(goal: Goal, title = '', start?: string): Goal[] {
  if (!title.trim() || !start) return [goal]
  const { creator, shared, kind, repeat, until } = goal
  const other = newGoal({
    title: title.trim(),
    creator,
    shared,
    kind,
    start,
    repeat,
    until,
  })
  return start < goal.start ? [other, goal] : [goal, other]
}
