import type { Task } from './tasks'

/** How much of a picture is built with one task. All of them make one. */
export type Part = { id: string; size: number }
export type Progress = {
  /** What there are bricks for, from the lower edge up. */
  parts: Part[]
  /** How much of it stands, from 0 to 1, and how much there are bricks for. */
  laid: number
  earned: number
  /** How many points are still missing. */
  left: number
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)

/**
 * How far a picture is. `built` are the parts this device has put up. They stay
 * as they are when more is written on the list: what is still to do shares the
 * rest of the picture. It is whole exactly when `enough` of the points are made.
 */
export function progressOf(built: Part[], tasks: Task[], enough = 1): Progress {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const isDone = ({ id }: { id: string }) => !!byId.get(id)?.done
  const parts = built.filter(isDone).map((part) => ({ ...part }))
  const need = Math.ceil(enough * sum(tasks.map(({ points }) => points)))
  let left = need - sum(parts.map(({ id }) => byId.get(id)!.points))
  let room = 1 - sum(parts.map(({ size }) => size))
  // It was whole, and then there was more to do. That has to go somewhere.
  if (room < 1e-6 && left > 0) {
    room = left / need
    for (const part of parts) part.size *= 1 - room
  }
  const laid = room > 1e-6 ? 1 - room : 1

  const stands = new Set(parts.map(({ id }) => id))
  const more = tasks
    .filter((task) => isDone(task) && !stands.has(task.id))
    .sort((a, b) => a.done!.at.localeCompare(b.done!.at))
  for (const { id, points } of more) {
    if (left <= 0) break
    const size = room * Math.min(1, points / left)
    parts.push({ id, size })
    room -= size
    left -= points
  }
  left = Math.max(0, left)
  if (!left && parts.length) {
    // What was still to do may have been erased.
    parts.at(-1)!.size += room
    room = 0
  }
  return { parts, laid, earned: 1 - room, left }
}
