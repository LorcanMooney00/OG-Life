import { mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'
import { alertFor } from './goalAlert'
import {
  firstDay,
  hasWeekday,
  isOn,
  pageOf,
  weekRhythms,
  type Goal,
} from './goals'
import { readRepeat } from './writtenRepeat'

/** What was answered on a goal's slip. The rest is as it was. */
export type Answers = Partial<
  Pick<Goal, 'title' | 'shared' | 'kind' | 'start' | 'repeat' | 'until'> & {
    /** Another day of the week for it. Monday is 0. */
    weekday: number
  }
>

/** At most once in any week, so that the week says which time is meant. */
const isWeekly = ({ repeat }: Goal) => repeat in weekRhythms

/**
 * With what the words of a new goal say, as on the lines of a page: "Bins out
 * every other Tuesday". Whatever is picked by hand comes first.
 */
export function readAnswers(answers: Answers, open: Date): Answers {
  const { title = '', kind, repeat, start } = answers
  const said = readRepeat(title, open)
  const forDay = said.start || !((said.repeat ?? 'once') in weekRhythms)
  if (!said.repeat || repeat === 'once') return answers
  if (kind === 'aim' || (kind === 'week' && forDay)) return answers
  return {
    ...answers,
    title: said.title,
    repeat: repeat ?? said.repeat,
    start: start ?? (said.start && toYmd(said.start)),
  }
}

/**
 * The first day, on another weekday of its week, so that its ticks move along.
 * What is still to come doesn't move to a day that is over, but to the next of
 * its weeks. Monday is 0.
 */
function moveToWeekday(
  start: string,
  weekday: number,
  today: Date,
  weeks: number,
) {
  const now = toYmd(today)
  // A date that is only half typed is none.
  const from = start || now
  const day = addDays(mondayOf(parseYmd(from)), weekday)
  const isOver = from >= now && toYmd(day) < now
  return toYmd(isOver ? addDays(day, 7 * weeks) : day)
}

/** Without the answers that no longer apply, and with a first day that suits. */
function settle(goal: Goal): Goal {
  const { kind, start, repeat: said, until } = goal
  if (kind === 'aim') return { ...goal, repeat: 'once' }
  const repeat = kind === 'day' || isWeekly(goal) ? said : 'weekly'
  return {
    ...goal,
    // A date that is only half typed is left alone.
    start: start && pageOf(kind, firstDay(parseYmd(start), repeat)),
    repeat,
    until: repeat === 'once' ? null : until,
  }
}

/** Where to start, if nobody picks a day. `open` is the page that is open. */
function startOf(goal: Goal, kind: Goal['kind'], open: Date, today: Date) {
  if (kind === goal.kind) return goal.start
  if (kind === 'aim') return toYmd(today)
  if (goal.kind === 'aim') return toYmd(open)
  if (kind === 'week') return goal.start
  return toYmd(addDays(parseYmd(goal.start), (open.getDay() + 6) % 7))
}

/** Where something that was ticked on that page is to be found now. */
function follow(was: Goal, now: Goal, page: string) {
  const day = parseYmd(page)
  if (now.kind === 'week') return pageOf('week', day)
  if (!isWeekly(was) || !isWeekly(now)) return page
  const week = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(day), i))
  const on = [day, ...week].find((day) => isOn({ ...now, skipped: [] }, day))
  return on ? toYmd(on) : page
}

/**
 * The ticks move along within their week, or nobody has done what they say. None
 * is carried to a day that is still to come: that is for somebody to tick.
 */
function carryTicks(was: Goal, now: Goal, today: string): Goal {
  const once = now.repeat === 'once'
  // Doing something every week is not the same as having reached it.
  if (once && was.repeat !== 'once' && now.kind === 'aim')
    return { ...now, done: [], skipped: [] }
  if (now.kind === 'aim') return { ...now, skipped: [] }
  const moved = (pages: string[]) => [
    ...new Set(pages.map((page) => follow(was, now, page))),
  ]
  const done = moved(was.done).filter((page) => page <= today)
  if (once)
    return {
      ...now,
      done:
        was.repeat === 'once' && now.start <= today
          ? done
          : done.filter((page) => page === now.start),
      skipped: [],
    }
  return {
    ...now,
    done,
    // Leaving out a day does not leave out the week it was in.
    skipped:
      now.kind === was.kind || isWeekly(was)
        ? moved(was.skipped).filter((page) => !done.includes(page))
        : [],
  }
}

/**
 * The goal as its slip leaves it. Something that is told to come only once stays
 * on the pages it has been on, and ends with the one that is `open`.
 */
export function changeGoal(
  goal: Goal,
  { weekday, ...answers }: Answers,
  open: Date,
  today: Date,
): Goal {
  const kind = answers.kind ?? goal.kind
  const said: Goal = {
    ...goal,
    ...answers,
    title: answers.title?.trim() || goal.title,
    start: answers.start ?? startOf(goal, kind, open, today),
    alert: alertFor(goal, kind),
  }
  const { start, repeat, until } = goal
  // Always from the same day, so that a wrong tap can be put right.
  if (weekday !== undefined && hasWeekday(said)) {
    // What takes turns with another must not end up in the same weeks.
    const weeks = goal.repeat === 'biweekly' ? 2 : 1
    said.start = moveToWeekday(said.start, weekday, today, weeks)
  }
  if (kind === goal.kind && said.start === start)
    if (said.repeat === repeat && said.until === until) return said
  const now = settle(said)
  const series = settle({ ...said, repeat, until: null })
  const page = pageOf(kind, open)
  const stops =
    repeat !== 'once' &&
    kind !== 'aim' &&
    now.repeat === 'once' &&
    answers.start === undefined &&
    page > series.start
  if (!stops) return carryTicks(goal, now, toYmd(today))
  const last = addDays(parseYmd(page), kind === 'week' ? 6 : 0)
  return carryTicks(goal, { ...series, until: toYmd(last) }, toYmd(today))
}
