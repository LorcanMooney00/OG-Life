import type { Mesh, Point } from '../../../geometry'
import { add, tube } from '../../shapes'
import { around, chance, needle, spots } from '../fir'

/** From deep inside to the tips. */
const tones = spots([
  ...(['fir0', 'fir0', 'fir1', 'fir1'] as const),
  ...(['fir2', 'fir2', 'fir3', 'fir4'] as const),
])
/** Where the lowest branches grow, and how high the top of the tree is. */
const LOW = 86
export const HIGH = 268
const WIDE = 84
const TIERS = 11
/** How long needles are at the top, and further down. */
const NEEDLES = [9.5, 12.5]

/** How far it reaches out at each height. */
export const reach = (y: number) => {
  const up = Math.max(0, Math.min(1, (HIGH - y) / (HIGH - LOW)))
  return 7 + WIDE * up ** 0.95
}

/** How high each tier of branches is. They are closer together further up. */
const height = (tier: number) =>
  LOW + (HIGH - LOW - 12) * (tier / (TIERS - 1)) ** 0.88

type Branch = { from: number; long: number; turn: number; lift: number }

/** Down at first, and up again at the tip. */
const along = ({ from, long, turn, lift }: Branch, t: number): Point => {
  const out = long * (t - 0.06 * t ** 4)
  const rise = long * (lift * t - 0.72 * t * t + 0.34 * t ** 4)
  return [Math.sin(turn) * out, from + rise, Math.cos(turn) * out]
}

/** All of them, tier by tier, and fewer the higher they are. */
function grown(): Branch[] {
  return Array.from({ length: TIERS }, (_, tier) => tier).flatMap((tier) => {
    const up = tier / (TIERS - 1)
    const y = height(tier)
    const count = Math.round(12 - 5 * up)
    return Array.from({ length: count }, (_, i): Branch => {
      const luck = chance(i, tier + 40)
      const turn = ((i + tier * 0.38 + 0.5 * luck) / count) * Math.PI * 2
      const from = y + 12 * (1 - up / 2) * (chance(i, tier + 60) - 0.5)
      const lift = 0.1 + 0.8 * up ** 1.4
      const long = reach(y) * (0.86 + 0.26 * chance(i, tier + 80))
      return { from, long, turn, lift }
    })
  })
}

/** The branches of a little fir. Those at the back are never seen. */
export function branches(mesh: Mesh) {
  const top = [0, 1, 2].map((i): Point => [0, HIGH - 44 + i * 20, 0])
  dress(mesh, top, { long: 90, from: HIGH, seed: 3 })
  let seed = 0
  for (const branch of grown()) {
    // The top is thin enough to see those behind it.
    if (Math.cos(branch.turn) < (branch.long < 34 ? -0.8 : -0.25)) continue
    seed += 5
    const { long, turn, from } = branch
    const line = [0.2, 0.4, 0.6, 0.8, 1].map((t) => along(branch, t))
    add(mesh, (m) => tube(m, line, 1.1, 3), { tone: 'bark0' })
    dress(mesh, line.slice(1), { long: long * 0.7, from, seed })
    if (long < 22) continue
    // Smaller twigs to both sides, so that it is as flat and wide as a hand.
    for (const [i, t] of [0.45, 0.68].entries())
      for (const side of [-1, 1]) {
        const root = along(branch, t)
        const grow = long * (0.44 - 0.1 * i) * (0.8 + 0.4 * chance(seed, i))
        const way = turn + side * 0.8
        const twig = [0, 0.5, 1].map((s): Point => [
          root[0] + Math.sin(way) * grow * s,
          root[1] + grow * (-0.62 * s + 0.36 * s * s),
          root[2] + Math.cos(way) * grow * s,
        ])
        dress(mesh, twig, { long: grow, from, seed: seed + i * 2 + side })
      }
  }
}

/** Needles along a twig, darker the deeper they are in the tree. */
function dress(
  mesh: Mesh,
  line: Point[],
  { long, from, seed }: { long: number; from: number; seed: number },
) {
  const count = Math.round(4 + long * 0.6)
  const wide = 1 / reach(from)
  const [least, most] = NEEDLES
  const size = least + (most - least) * Math.min(1, reach(from) / 45)
  const needles = { long: size, count, seed }
  around(line, needles, (root, tip, out, luck) => {
    const inner = Math.min(1, Math.hypot(root[0], root[2]) * wide)
    const away = Math.hypot(tip[0], tip[2]) || 1
    const outer = Math.min(1, away * wide)
    // Palest at the tips, and on top of a branch.
    const pale = outer ** 2 * 0.72 + luck * 0.4 + out[1] * 0.14 - 0.12
    const tone = Math.max(0, Math.min(0.999, pale)) * tones.length
    needle(mesh, {
      ...{ root, tip, wide: size * 0.068, tone: tones[Math.floor(tone)] },
      open: [0.08 + 0.5 * inner ** 2, 0.1 + 0.9 * outer ** 2],
      facing: [
        out[0] * 0.4 + (tip[0] / away) * 0.75,
        out[1] * 0.6 + 0.3,
        out[2] * 0.3 + (tip[2] / away) * 0.4 + 0.35,
      ],
    })
  })
}

/** What is dark inside, tier by tier, or one would look right through it. */
export function inside(mesh: Mesh) {
  const teeth = 18
  // Turned away from the lamp, which is high up.
  const away: Point = [0, -0.6, 0.8]
  for (let tier = 0; tier < TIERS - 3; tier++) {
    const y = height(tier)
    const wide = reach(y)
    mesh.grid(teeth, 1, (u, v) => {
      const turn = (u - 0.5) * Math.PI * 1.2
      const tooth = Math.round(u * teeth + tier) % 2
      const out = wide * (v ? 0.08 : tooth ? 0.66 : 0.42)
      const high = v ? y + 12 : y - wide * (tooth ? 0.24 : 0.08)
      const at: Point = [Math.sin(turn) * out, high, Math.cos(turn) * out]
      return [at, away, tones[0], 0.5, 0.35]
    })
  }
}
