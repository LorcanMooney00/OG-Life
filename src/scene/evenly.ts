import { rayOf, seenAt, type Screen } from './eyes'
import type { Point } from './geometry'
import type { Pose, Walls } from './walk'

/** The way is looked at in so many pieces. */
const PIECES = 16
/** Where the reader looks to see how fast everything goes past, as parts of the screen. */
const SPOTS = [
  [0.5, 0.5],
  [0.1, 0.2],
  [0.9, 0.8],
]

/** How far off the wall is that is seen that way from there. */
const wallFrom = ([x, , z]: Point, [across, , out]: Point, walls: Walls) =>
  Math.min(
    across > 0 ? (walls.corner - x) / across : Infinity,
    out < 0 ? (walls.wall - z) / out : Infinity,
  )

/** How far what is on the walls goes on the screen for somebody who goes on from one place
 * to another that is close by. */
function goes(a: Pose, b: Pose, walls: Walls, size: number[]) {
  const [width, height, eye] = size
  const screen = (pose: Pose): Screen => ({ ...pose, width, height, eye })
  const squares = SPOTS.map(([across, down]) => {
    const [x, y] = [across * width, down * height]
    const ray = rayOf(screen(a), [x, y])
    const far = wallFrom(a.at, ray, walls)
    const from = a.at.map((n, i) => n + far * ray[i] - b.at[i]) as Point
    from[2] += eye
    const { left, top } = seenAt(screen(b), from)
    return (left - x) ** 2 + (top - y) ** 2
  })
  return Math.sqrt(squares.reduce((sum, n) => sum + n) / SPOTS.length)
}

/**
 * Has somebody go along a `way` as evenly as they see it, however long each part of it is:
 * says where on it they are once they have seen that part of all that goes past. With the
 * whole room in front of them, which is through a wide lens, they take more time to look.
 */
export function evenly(
  way: (at: number) => Pose,
  walls: Walls,
  size: number[],
) {
  const poses = Array.from({ length: PIECES + 1 }, (_, i) => way(i / PIECES))
  const each = poses
    .slice(1)
    .map((pose, i) => goes(poses[i], pose, walls, size) / pose.lens)
  /** How much goes past in one piece of the way, at the beginning of each of them. */
  const past = poses.map(
    (_, i) => ((each[i - 1] ?? each[i]) + (each[i] ?? each[i - 1])) / 2,
  )
  const until = [0]
  for (let i = 0; i < PIECES; i++)
    until.push(until[i] + (past[i] + past[i + 1]) / 2)

  return (part: number) => {
    const seen = part * until[PIECES]
    if (part <= 0 || part >= 1 || !seen) return part
    const i = until.findLastIndex((n) => n <= seen)
    // From one to the next that grows evenly, so nothing changes at once.
    const [a, b] = [past[i], past[i + 1]]
    const more = seen - until[i]
    const at = (2 * more) / (a + Math.sqrt(a * a + 2 * (b - a) * more))
    return (i + at) / PIECES
  }
}
