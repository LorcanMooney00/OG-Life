import { mondayOf } from '../calendarGrid'
import { addDays, toYmd } from '../date'
import { pageOf, type Goal } from '../goals'
import { progressOf, type Part, type Progress } from './progress'
import type { Stone } from './stones'
import {
  daysOfWeek,
  tasksOfMonth,
  tasksOn,
  type StoneOf,
  type Task,
} from './tasks'

/** Today's picture for both, the one for the week, and the reader's own. */
export type Place = 'day' | 'week' | 'own'
/** The week's has lanterns on it as well, which are built by themselves. */
export type Layer = 'day' | 'lake' | 'lanterns' | 'own'
export const layersOf: Record<Place, Layer[]> = {
  day: ['day'],
  week: ['lake', 'lanterns'],
  own: ['own'],
}

export type Picture = Progress & {
  /** The day, or the first day of the week or month, that it is for. */
  page: string
  /** Whether there is anything to do for it at all. */
  has: boolean
  /** The stones of whoever built each of its parts. */
  stones: Stone[][]
}
/** What this device has built so far. */
export type Built = Partial<Record<Layer, { page: string; parts: Part[] }>>
/** What was built in a week, and which one that is, counted from long ago. */
export type Week = {
  lake: Picture
  lanterns: Picture
  number: number
  /** How many tasks are not done, and how many days are not whole. */
  left: number
}
export type Pictures = {
  day: Picture
  week: Week
  own: Picture
  /** The stone of whoever looks. */
  stone: Stone
  /** The last weeks there was anything to do in, the oldest first. */
  past: Week[]
}

/** How many of the weeks before there is room for. */
const PAST = 4
/** A month is long, so a little less than all of it makes one's own picture. */
const ENOUGH = 0.75

function weekOf(goals: Goal[], date: Date, stoneOf: StoneOf, built: Built) {
  const page = pageOf('week', date)
  const tasks = tasksOn(goals, 'week', date, stoneOf)
  const days = daysOfWeek(goals, date, stoneOf)
  // Without one of the two, the other builds the whole picture. What it has built
  // stays when there is something of both after all.
  const both = (layer: Layer, own: Task[], others: Task[]) => {
    const { page: when, parts } = built[layer] ?? {}
    const stands = ({ id, done }: Task) =>
      done && when === page && parts?.some((part) => part.id === id)
    return picture(
      layer,
      page,
      own.length ? [...own, ...others.filter(stands)] : others,
      built,
    )
  }
  return {
    lake: both('lake', tasks, days),
    lanterns: both('lanterns', days, tasks),
    left: [...tasks, ...days].filter(({ done }) => !done).length,
    number: Math.round(+mondayOf(date) / (7 * 86_400_000)),
  }
}

function picture(
  layer: Layer,
  page: string,
  tasks: Task[],
  built: Built,
  enough = 1,
): Picture {
  const kept = built[layer]
  const progress = progressOf(
    kept?.page === page ? kept.parts : [],
    tasks,
    enough,
  )
  const stones = new Map(tasks.map(({ id, done }) => [id, done?.stones ?? []]))
  return {
    ...progress,
    page,
    has: tasks.length > 0,
    stones: progress.parts.map(({ id }) => stones.get(id)!),
  }
}

/** All the pictures on the shelves, as they are today. */
export function picturesOf(
  goals: Goal[],
  today: Date,
  { stone, stoneOf, built }: { stone: Stone; stoneOf: StoneOf; built: Built },
): Pictures {
  const shared = goals.filter((goal) => goal.shared)
  const own = goals.filter((goal) => !goal.shared)
  const forToday = tasksOn(shared, 'day', today, stoneOf)
  const forMonth = tasksOfMonth(own, today, stoneOf)
  return {
    day: picture('day', toYmd(today), forToday, built),
    week: weekOf(shared, today, stoneOf, built),
    own: picture('own', pageOf('month', today), forMonth, built, ENOUGH),
    stone,
    // What nobody built in time is simply there, as far as the week got.
    past: Array.from({ length: PAST }, (_, i) =>
      weekOf(shared, addDays(today, 7 * (i - PAST)), stoneOf, {}),
    ).filter((week) => week.lake.has),
  }
}

/** The one or two that are built in one place. */
const builtIn = ({ day, week, own }: Pictures, place: Place) =>
  ({
    day: [['day', day]],
    week: [
      ['lake', week.lake],
      ['lanterns', week.lanterns],
    ],
    own: [['own', own]],
  })[place] as [Layer, Picture][]

/** The same, with everything built that there are bricks for in one place. */
export const buildUp = (
  built: Built,
  pictures: Pictures,
  place: Place,
): Built => ({
  ...built,
  ...Object.fromEntries(
    builtIn(pictures, place).map(([layer, { page, parts }]) => [
      layer,
      { page, parts },
    ]),
  ),
})

/** Whether there are bricks that wait to be built with. */
export const waits = (pictures: Pictures, place: Place) =>
  builtIn(pictures, place).some(([, { laid, earned }]) => earned > laid)
