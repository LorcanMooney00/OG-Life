import type { Mesh, Point } from '../../../geometry'
import { add, curve, tube } from '../../shapes'
import { around, chance, needle, spots } from '../fir'

/** From deep inside the bunch to the tips. */
const tones = spots(['fir0', 'fir1', 'fir1', 'fir2', 'fir2', 'fir3', 'fir4'])
/** How long the needles are. */
const LONG = 13
/** Nothing grows on the stems below this height, where they stand close. */
const BARE = 9
/** From one pair of side shoots to the next. */
const APART = 27

const mix = (a: Point, b: Point, t: number) =>
  a.map((n, axis) => n + (b[axis] - n) * t) as Point
const unit = (p: number[]) => {
  const long = Math.hypot(...p) || 1
  return p.map((n) => n / long) as Point
}
const cross = ([a, b, c]: Point, [x, y, z]: Point): Point =>
  unit([b * z - c * y, c * x - a * z, a * y - b * x])
const length = (line: Point[]) =>
  line
    .slice(1)
    .reduce(
      (sum, p, i) => sum + Math.hypot(...p.map((n, a) => n - line[i][a])),
      0,
    )

/** All of it but what is deep in the vase, where nobody sees it. */
const stem = (points: Point[]) => curve(points, 3).slice(2)

/** The spot this far along a line, from 0 to 1, and which way it goes there. */
function spot(line: Point[], t: number) {
  const on = Math.min(0.9999, t) * (line.length - 1)
  const [a, b] = [line[Math.floor(on)], line[Math.floor(on) + 1]]
  return { at: mix(a, b, on % 1), way: unit(b.map((n, axis) => n - a[axis])) }
}

/** Less light gets to what is low in the bunch, or at the back of it. */
const light = ([, y, z]: Point) =>
  Math.max(0.3, Math.min(1, 0.45 + y / 110)) * (z < -8 ? 0.8 : 1)

/** They are palest at the tip of the twig, where they are young. */
function needles(mesh: Mesh, line: Point[], seed: number) {
  const count = Math.round(length(line) * 0.72 + 4)
  let n = 0
  around(line, { long: LONG, count, seed }, (root, tip, out, luck) => {
    const along = n++ / count
    const pale = along ** 2 * 0.5 + luck * 0.45 + out[1] * 0.14
    const open = light(root)
    needle(mesh, {
      ...{ root, tip, wide: LONG * 0.072, open: [open * 0.45, open] },
      facing: [out[0] * 0.55, out[1] * 0.6 + 0.3, 0.75],
      tone: tones[Math.floor(Math.max(0, Math.min(0.99, pale)) * tones.length)],
    })
  })
}

/** A sprig of fir with pairs of side shoots, as flat as a hand that `faces` some
 * way. */
export function bough(mesh: Mesh, points: Point[], faces: Point, seed: number) {
  const line = stem(points)
  add(mesh, (m) => tube(m, line, 1.2, 3), { tone: 'bark1' })
  const green = line.slice(line.findIndex(([, y]) => y > BARE))
  needles(mesh, green, seed)
  const long = length(green)
  const pairs = Math.round(long / APART)
  for (let i = 0; i < pairs; i++)
    for (const side of [-1, 1]) {
      const luck = chance(i * 2 + side, seed)
      const t = (i + 0.55 + 0.3 * luck) / pairs
      const { at, way } = spot(green, t)
      const aside = cross(way, unit(faces))
      const own =
        (9 + long * 0.3 * (1 - t)) * (0.8 + 0.45 * chance(side, seed + i))
      // Away from the stem at first, then more and more along with it.
      const shoot = [0, 0.5, 1].map((s) => {
        const [on, off] = [0.52 + 0.26 * s, side * (0.88 - 0.24 * s)]
        return at.map(
          (n, a) => n + own * s * (way[a] * on + aside[a] * off),
        ) as Point
      })
      add(mesh, (m) => tube(m, shoot, 0.7, 2), { tone: 'bark1' })
      needles(mesh, shoot, seed + i * 2 + side)
    }
}

/** A bare twig with two side twigs, and berries that sit close to them. */
export function berried(mesh: Mesh, points: Point[], seed: number) {
  const line = stem(points)
  add(mesh, (m) => tube(m, line, 1.4, 3), { tone: 'bark2' })
  cluster(mesh, line, [0.64, 0.83, 1], seed)
  for (const [i, t] of [0.48, 0.7].entries()) {
    const { at, way } = spot(line, t)
    const side = (i + seed) % 2 ? 1 : -1
    const long = length(line) * (0.21 - i * 0.05)
    const own = curve(
      [0, 0.45, 1].map((s): Point => [
        at[0] + long * (way[0] * s + side * 0.8 * s ** 0.7),
        at[1] + long * way[1] * s,
        at[2] + long * (way[2] + 0.25) * s,
      ]),
      2,
    )
    add(mesh, (m) => tube(m, own, 0.75, 3), { tone: 'bark2' })
    cluster(mesh, own, [1], seed + i + 1)
  }
}

/** One to three berries around the twig, at each of these spots along it. */
function cluster(mesh: Mesh, line: Point[], along: number[], seed: number) {
  along.forEach((t, i) => {
    const { at, way } = spot(line, t)
    const count = 1 + Math.floor(chance(i, seed) * 2.6)
    for (let n = 0; n < count; n++) {
      const turn = n * 2.3 + chance(i, seed + 1) * 6
      const radius = 3.1 + 1.4 * chance(n + i * 3, seed + 2)
      const up = (n - (count - 1) / 2) * 4.4
      const off = [Math.cos(turn) * 1.15, 0.3, 0.3 + Math.abs(Math.sin(turn))]
      berry(
        mesh,
        at.map((m, a) => m + way[a] * up + off[a] * radius) as Point,
        radius,
      )
    }
  })
}

/** A berry with the dark little star at its end. Its back is never seen, so there
 * is none. */
function berry(mesh: Mesh, at: Point, radius: number) {
  const lit = light(at)
  const dome = (m: Mesh) =>
    m.grid(7, 3, (u, v) => {
      const [a, b] = [u * Math.PI * 2, v * 1.85]
      const out = Math.sin(b)
      const n: Point = [out * Math.cos(a), out * Math.sin(a), Math.cos(b)]
      // Hardly any light comes from below, which makes it round.
      const open = lit * (0.4 + 0.6 * Math.max(0, 0.45 + 0.55 * n[1]))
      return [at.map((c, axis) => c + n[axis] * radius) as Point, n, 0, 0, open]
    })
  add(mesh, dome, { tone: 'berry' })
  const [x, y, z] = [0.3, -0.35, 0.95].map((n, a) => at[a] + n * radius)
  const dot = 0.24 * radius
  const star = (m: Mesh) =>
    m.grid(1, 1, (u, v) => {
      const spot: Point = [x + (u + v - 1) * dot, y + (v - u) * dot, z]
      return [spot, [0, 0, 1], 0, 0, 0.5]
    })
  add(mesh, star, { tone: 'bark0' })
}
