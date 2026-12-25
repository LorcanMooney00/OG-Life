import { mondayOf } from '../calendarGrid'
import { addDays, toYmd } from '../date'
import { goalsOn, handOf, isDone, pageOf, type Goal } from '../goals'
import { otherStone, type Stone } from './stones'

/** Something a picture is built with, once it is done. */
export type Task = {
  id: string
  points: number
  /** When, and the stone of whoever did it, or both. */
  done?: { at: string; stones: Stone[] }
}
/** The stone of the person with this id. */
export type StoneOf = (id: string) => Stone

/** A task for a day is one point and one for a week two, whoever does it. */
const POINTS = { day: 1, week: 2, month: 4, aim: 0 }

/** What there is to do on a day, or in the week or month of that day. */
export function tasksOn(
  goals: Goal[],
  kind: Goal['kind'],
  date: Date,
  stoneOf: StoneOf,
) {
  const page = pageOf(kind, date)
  return goalsOn(goals, kind, date).map((goal): Task => {
    const hand = handOf(goal, page)
    const stone = stoneOf(hand?.by ?? goal.creator)
    const stones = hand?.together ? [stone, otherStone(stone)] : [stone]
    return {
      id: goal.id + ':' + page,
      points: POINTS[kind],
      done: isDone(goal, page) ? { at: hand?.at ?? '', stones } : undefined,
    }
  })
}

const daysFrom = (first: Date, count: number) =>
  Array.from({ length: count }, (_, i) => addDays(first, i))

/** Every day of the week with something to do. It is done once all of that is. */
export function daysOfWeek(
  goals: Goal[],
  date: Date,
  stoneOf: StoneOf,
): Task[] {
  return daysFrom(mondayOf(date), 7).flatMap((day) => {
    const done = tasksOn(goals, 'day', day, stoneOf).map((task) => task.done)
    if (!done.length) return []
    const all = done.every((one) => !!one) && {
      at: done
        .map(({ at }) => at)
        .sort()
        .at(-1)!,
      stones: [...new Set(done.flatMap(({ stones }) => stones))],
    }
    return [{ id: toYmd(day), points: 1, done: all || undefined }]
  })
}

/** All there is in a month. A week is part of the month it begins in. */
export function tasksOfMonth(goals: Goal[], date: Date, stoneOf: StoneOf) {
  const [year, month] = [date.getFullYear(), date.getMonth()]
  const length = new Date(year, month + 1, 0).getDate()
  return [
    ...daysFrom(new Date(year, month, 1), length).flatMap((day) => [
      ...tasksOn(goals, 'day', day, stoneOf),
      ...(day.getDay() === 1 ? tasksOn(goals, 'week', day, stoneOf) : []),
    ]),
    ...tasksOn(goals, 'month', date, stoneOf),
  ]
}
