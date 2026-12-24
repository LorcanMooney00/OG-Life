import { mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'
import { firstDay, isOn, pageOf, weekRhythms, type Goal } from './goals'

/** What there is to answer on the slip of a goal. */
export type Answers = Partial<
  Pick<Goal, 'title' | 'shared' | 'kind' | 'start' | 'repeat' | 'until'>
>

/** At most once in any week, so that a week says which time was meant. */
const isWeekly = ({ repeat }: Goal) => repeat in weekRhythms

/** Without the answers that no longer apply, and with a first day that suits. */
function settle(goal: Goal, today: Date): Goal {
  const { kind, start, until } = goal
  if (kind === 'aim') return { ...goal, start: toYmd(today), repeat: 'once' }
  const repeat = kind === 'day' || isWeekly(goal) ? goal.repeat : 'weekly'
  return {
    ...goal,
    // A date that is only half typed is left alone.
    start: start && pageOf(kind, firstDay(parseYmd(start), repeat)),
    repeat,
    until: repeat === 'once' ? null : until,
  }
}

/** Where the ticks of `was` are to be found now. */
function follow(was: Goal, now: Goal, page: string) {
  const day = parseYmd(page)
  if (now.kind === 'week') return pageOf('week', day)
  if (!isWeekly(was) || !isWeekly(now)) return page
  const monday = mondayOf(day)
  const week = [day, ...Array.from({ length: 7 }, (_, i) => addDays(monday, i))]
  const on = week.find((date) => isOn({ ...now, skipped: [] }, date))
  return on ? toYmd(on) : page
}

/** What was ticked stays ticked, unless that would tick what nobody has done. */
function carry(was: Goal, now: Goal): Goal {
  if (now.kind === 'aim')
    return { ...now, done: was.repeat === 'once' ? was.done : [], skipped: [] }
  const moved = (pages: string[]) => [
    ...new Set(pages.map((page) => follow(was, now, page))),
  ]
  const done = moved(was.done)
  if (now.repeat === 'once')
    return {
      ...now,
      done:
        was.repeat === 'once' ? done : done.filter((page) => page === now.start),
      skipped: [],
    }
  // A day that was left out does not leave out all of its week.
  const skipped = now.kind === was.kind || isWeekly(was) ? moved(was.skipped) : []
  return { ...now, done, skipped: skipped.filter((day) => !done.includes(day)) }
}

/**
 * A goal with what was changed on its slip. `open` is the day of the page it was
 * opened on: something that is told to come only once stays on the pages it has
 * been on, and ends with that one.
 */
export function changeGoal(
  goal: Goal,
  answers: Answers,
  open: Date,
  today: Date,
): Goal {
  const said = { ...goal, ...answers, title: (answers.title ?? goal.title).trim() }
  const when = ['kind', 'start', 'repeat', 'until'] as const
  if (when.every((key) => said[key] === goal[key])) return said
  const now = settle(said, today)
  const page = pageOf(now.kind, open)
  const before = settle({ ...said, repeat: goal.repeat, until: null }, today)
  if (
    goal.repeat !== 'once' &&
    now.kind !== 'aim' &&
    now.repeat === 'once' &&
    now.start === settle({ ...now, start: goal.start }, today).start &&
    page > before.start
  )
    return carry(goal, {
      ...before,
      until: toYmd(addDays(parseYmd(page), now.kind === 'week' ? 6 : 0)),
    })
  return carry(goal, now)
}
