import { mondayOf } from './calendarGrid'
import { addDays, parseYmd, toYmd } from './date'
import { createId } from './id'

export const rhythms = {
  once: 'Once',
  daily: 'Every day',
  weekdays: 'Mon–Fri',
  weekends: 'Weekends',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
}
export type Rhythm = keyof typeof rhythms
const { once, weekly, biweekly, monthly } = rhythms
/** How often each kind can come: at most once in its week or month. */
export const rhythmsOf: Record<Goal['kind'], Partial<typeof rhythms>> = {
  day: rhythms,
  week: { once, weekly, biweekly, monthly },
  month: { once, monthly },
  aim: { once },
}

export type Goal = {
  id: string
  title: string
  creator: string
  /** Whether a partner sees it too. Nobody else gets to see any other. */
  shared: boolean
  /** To do on a day, on any day of a week or a month, or to reach some time. */
  kind: 'day' | 'week' | 'month' | 'aim'
  /** The first page it is on, see `pageOf`, or the day an aim was set. */
  start: string
  repeat: Rhythm
  /** The last day it comes round, or the day to reach an aim by. */
  until: string | null
  /** When to send an alert, if at all. See `goalAlert.ts`. */
  alert: number | null
  position: number
  /** The pages it is ticked on, and those it is left out of. See `pageOf`. */
  done: string[]
  skipped: string[]
  /** Who ticked it, by page. Only of use for a page that is in `done`. */
  hands?: Record<string, Hand>
}

/** Who ticked a goal, when, and whether they did it with their partner. */
export type Hand = { by: string | null; at: string; together: boolean }

/** Something new, for once and for its writer only unless `changes` says so. */
export function newGoal(
  changes: Partial<Goal> & Pick<Goal, 'title' | 'creator' | 'kind' | 'start'>,
): Goal {
  return {
    id: createId(),
    shared: false,
    repeat: 'once',
    until: null,
    alert: null,
    position: Date.now(),
    done: [],
    skipped: [],
    ...changes,
  }
}

/** Whether it has a day of the week to come on. */
export const hasWeekday = ({ kind, repeat }: Goal) =>
  kind === 'day' && (repeat === 'weekly' || repeat === 'biweekly')

/** Monday is 0. */
export const weekdayOf = (ymd: string) => (parseYmd(ymd).getDay() + 6) % 7

/** The page a date is on: the day itself, or the first day of its week or month. */
export function pageOf(kind: Goal['kind'], date: Date) {
  if (kind === 'month') return toYmd(turn(kind, date, 0))
  return toYmd(kind === 'week' ? mondayOf(date) : date)
}

/** A day that many pages later. For a month it is the first one. */
export function turn(kind: Goal['kind'], date: Date, pages = 1) {
  if (kind === 'month')
    return new Date(date.getFullYear(), date.getMonth() + pages, 1)
  return addDays(date, kind === 'week' ? 7 * pages : pages)
}

/** The last day of the page a date is on. */
export const lastDayOf = (kind: Goal['kind'], date: Date) =>
  addDays(turn(kind, parseYmd(pageOf(kind, date))), -1)

const isWeekend = (date: Date) => date.getDay() % 6 === 0

/** The 31st is the last day of a shorter month. */
function sameDate(start: Date, date: Date) {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return date.getDate() === Math.min(start.getDate(), last)
}

function comesRound(goal: Goal, page: string) {
  // Before any reckoning with dates, as most goals are for once and long over.
  if (goal.repeat === 'once') return page === goal.start
  const date = parseYmd(page)
  const start = parseYmd(goal.start)
  // Rounded, as a day is an hour longer or shorter when the clocks change.
  const days = Math.round((+date - +start) / 86_400_000)
  switch (goal.repeat) {
    case 'daily':
      return true
    case 'weekdays':
      return !isWeekend(date)
    case 'weekends':
      return isWeekend(date)
    case 'weekly':
      return days % 7 === 0
    case 'biweekly':
      return days % 14 === 0
    case 'monthly': {
      // For a week, the one that has the date in it.
      const length = goal.kind === 'week' ? 7 : 1
      return Array.from({ length }, (_, i) => addDays(date, i)).some((day) =>
        sameDate(start, day),
      )
    }
  }
}

/** Whether it is there to do on that day, or in the week or month of that day. */
export function isOn(goal: Goal, date: Date) {
  const page = pageOf(goal.kind, date)
  return (
    goal.kind !== 'aim' &&
    page >= goal.start &&
    (!goal.until || page <= goal.until) &&
    !goal.skipped.includes(page) &&
    comesRound(goal, page)
  )
}

export const inOrder = (goals: Goal[]) =>
  [...goals].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

export const goalsOn = (goals: Goal[], kind: Goal['kind'], date: Date) =>
  inOrder(goals.filter((goal) => goal.kind === kind && isOn(goal, date)))

/** Once is once, whichever day it was ticked on. */
export const isDone = ({ repeat, done }: Goal, page: string) =>
  repeat === 'once' ? done.length > 0 : done.includes(page)

/** The same goal, ticked on that page by someone, or no longer ticked. */
export function tick(goal: Goal, page: string, by: string | null = null): Goal {
  const others =
    goal.repeat === 'once' ? [] : goal.done.filter((day) => day !== page)
  if (isDone(goal, page)) {
    const hands = { ...goal.hands }
    delete hands[tickedPage(goal, page)]
    return { ...goal, done: others, hands }
  }
  const hand = { by, at: new Date().toISOString(), together: false }
  return {
    ...goal,
    done: [...others, page],
    hands: { ...goal.hands, [page]: hand },
  }
}

/** The page its tick for that one is on. Once is once, whichever day that was. */
const tickedPage = ({ repeat, done }: Goal, page: string) =>
  repeat === 'once' ? done[0] : page

/** Who ticked it for that page, as far as is known. */
export const handOf = (goal: Goal, page: string): Hand | undefined =>
  isDone(goal, page) ? goal.hands?.[tickedPage(goal, page)] : undefined

/** The same goal, done together on that page or by one of them alone. */
export function doneTogether(
  goal: Goal,
  page: string,
  together: boolean,
): Goal {
  const hand = handOf(goal, page)
  if (!hand) return goal
  const hands = {
    ...goal.hands,
    [tickedPage(goal, page)]: { ...hand, together },
  }
  return { ...goal, hands }
}

/** The day an aim was reached on is still a day to see it. */
export function aimsOn(goals: Goal[], today: Date) {
  const aims = inOrder(goals.filter(({ kind }) => kind === 'aim'))
  const isPast = ({ done }: Goal) =>
    done.length > 0 && !done.includes(toYmd(today))
  return {
    open: aims.filter((aim) => !isPast(aim)),
    reached: aims.filter(isPast),
  }
}

/** The first day that suits, as a weekend has no Tuesday in it. */
export function firstDay(date: Date, repeat: Rhythm) {
  const weekday = date.getDay()
  if (repeat === 'weekends' && !isWeekend(date))
    return addDays(date, 6 - weekday)
  if (repeat === 'weekdays' && isWeekend(date))
    return addDays(date, weekday === 6 ? 2 : 1)
  return date
}

/** The next page it is on, from that date on. None if it is over. */
function nextPage(goal: Goal, from: Date) {
  const page = pageOf(goal.kind, from)
  const last = goal.repeat === 'once' ? goal.start : goal.until
  if (last && page > last) return null
  let date = parseYmd(page > goal.start ? page : goal.start)
  // Far enough for one that comes every month, however often it is left out.
  const end = addDays(date, 35 * (goal.skipped.length + 1))
  for (; date < end; date = turn(goal.kind, date))
    if (isOn(goal, date)) return date
  return null
}

/** Everything that is not on that day's page, with the next time it comes. */
export function comingUp(goals: Goal[], date: Date) {
  return inOrder(goals)
    .filter((goal) => goal.kind !== 'aim' && !isOn(goal, date))
    .flatMap((goal) => {
      const next = nextPage(goal, turn(goal.kind, date))
      return next ? [{ goal, date: next }] : []
    })
    .sort((a, b) => +a.date - +b.date)
}

/**
 * The day to turn to for a goal: the open one if it is there, its first one if
 * that is not over, or else the next time it comes.
 */
export function dayToShow(goal: Goal, open: Date, today: Date) {
  if (goal.kind === 'aim' || isOn(goal, open)) return open
  if (goal.start >= pageOf(goal.kind, today))
    return isOn(goal, today) ? today : parseYmd(goal.start)
  return comingUp([goal], open)[0]?.date ?? parseYmd(goal.start)
}

/** What last week or month ended without. Repeats come round by themselves. */
export const leftOver = (goals: Goal[], kind: Goal['kind'], today: Date) =>
  goalsOn(goals, kind, turn(kind, today, -1)).filter(
    ({ repeat, done }) => repeat === 'once' && !done.length,
  )

/** The same goal, left out of one page. */
export const without = (goal: Goal, page: string): Goal => ({
  ...goal,
  done: goal.done.filter((day) => day !== page),
  skipped: [...goal.skipped, page],
})

/** The same goal, over before that page. Null if it was on none before it. */
export function endBefore(goal: Goal, page: string): Goal | null {
  const ended = { ...goal, until: toYmd(addDays(parseYmd(page), -1)) }
  return nextPage(ended, parseYmd(goal.start)) && ended
}

/** The position to give a goal that is put down between two others. */
function placeBetween(above?: Goal, below?: Goal) {
  if (above && below) return (above.position + below.position) / 2
  if (above) return above.position + 1000
  return below ? below.position - 1000 : Date.now()
}

/**
 * A list with the goal at `at` only just put down there. When two are too close
 * to put one between, those below it make way.
 */
export function putDown(list: Goal[], at: number): Goal[] {
  const placed = [...list]
  const position = placeBetween(list[at - 1], list[at + 1])
  placed[at] = { ...list[at], position }
  for (let i = 1; i < placed.length; i++) {
    const above = placed[i - 1].position
    if (placed[i].position <= above)
      placed[i] = { ...placed[i], position: above + 1000 }
  }
  return placed
}
