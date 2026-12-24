import { addDays, parseYmd, toYmd } from './date'
import {
  firstDay,
  newGoal,
  pageOf,
  weekRhythms,
  type Goal,
  type Rhythm,
} from './goals'
import { readRepeat, type Written } from './writtenRepeat'

/** What is written and picked on a line for a new goal, as far as it goes. */
type Draft = {
  text?: string
  choice?: Rhythm
  /** The first day that was picked, for what comes on a day of the week. */
  start?: string
  /** What is for the weeks between, if it comes every other week. */
  other?: string
}

/** Whether it has a day of the week to come on. */
export const hasWeekday = ({ kind, repeat }: Pick<Goal, 'kind' | 'repeat'>) =>
  kind === 'day' && (repeat === 'weekly' || repeat === 'biweekly')

/** The first such day from that date on. Monday is 0. */
export const nextWeekday = (from: Date, weekday: number) =>
  addDays(from, (weekday - from.getDay() + 8) % 7)

/** Monday is 0. */
export const weekdayOf = (ymd: string) => (parseYmd(ymd).getDay() + 6) % 7

const daysBetween = (a: string, b: string) =>
  Math.round((+parseYmd(b) - +parseYmd(a)) / 86_400_000)

/** How often the words on a line say it comes. None for an aim. */
export const readLine = (
  words: string,
  kind: Goal['kind'],
  date: Date,
): Written => (kind === 'aim' ? { title: words } : readRepeat(words, date))

/**
 * The goal that a line makes on the page of that date. Every other week could
 * start in two weeks, and `otherStart` is the one it doesn't start in.
 */
export function goalFromDraft(
  { text = '', choice, start: picked }: Draft,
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
  const isForDay = kind === 'day' || !!named || !(repeat in weekRhythms)
  const goal = newGoal({
    ...writer,
    title,
    kind: isForDay ? 'day' : kind,
    start: pageOf(isForDay ? 'day' : kind, firstDay(named ?? date, repeat)),
    repeat,
  })
  if (!hasWeekday(goal)) return { goal }

  const soonest = picked
    ? toYmd(nextWeekday(date, weekdayOf(picked)))
    : goal.start
  if (repeat === 'weekly') return { goal: { ...goal, start: soonest } }
  const weekAfter = toYmd(addDays(parseYmd(soonest), 7))
  // Counted from the day that was picked, as that may be over by now.
  return picked && daysBetween(picked, soonest) % 14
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
