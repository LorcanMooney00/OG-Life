import { Mesh, place, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import { add, type Part } from '../shapes'
import { antlers } from './reindeer/antlers'
import { BASE, base } from './reindeer/base'
import { carve } from './reindeer/carve'
import { woodsArt } from './reindeer/grain'
import { OAK, tint, WALNUT } from './reindeer/light'
import { rim } from './reindeer/limb'
import { ribbon } from './reindeer/ribbon'
import { ears, head, legs, tail, trunk } from './reindeer/shape'
import { shade, type Stick } from './shade'

/** Where it stands on its base, with its hoofs let in a little. */
const STANDS: Point = [-3, BASE[1] - 0.6, 0]

/** What of it keeps the light off the rest: its trunk, its neck, its head and its legs. */
const sticks: Stick[] = [
  { from: [-34, 121, 0], to: [52, 122, 0], radius: 17 },
  { from: [-46, 134, 0], to: [-64, 178, 0], radius: 9 },
  { from: [-66, 193, 0], to: [-92, 181, 0], radius: 7 },
  ...legs.map((leg) => ({ from: leg[4].at, to: leg.at(-6)!.at, radius: 5 })),
]

/** A reindeer carved from oiled oak, on a slab of walnut, with a ribbon on its neck. */
export function reindeer(): Part[] {
  const wood = add(new Mesh(), carved, { to: place(STANDS, 1) })
  const [x, , z] = STANDS
  const slab = base(
    legs.map((leg) => [leg.at(-1)!.at[0] + x, 0, leg.at(-1)!.at[2] + z]),
  )
  tint(slab, WALNUT)
  wood.join(slab)
  const paint = add(new Mesh(), trimmed, { to: place(STANDS, 1) })
  return [
    { mesh: wood, kind: BRICK, art: woodsArt },
    { mesh: paint, kind: BRICK, art: 'tones' },
  ]
}

function carved(wood: Mesh) {
  // Only what is near to where they meet.
  const thighs = legs.map((leg) => leg.slice(0, 11))
  const rump = trunk.slice(8)
  const root = tail.slice(0, 5)
  carve(wood, trunk, { sides: 22, joins: [...thighs, head, root] })
  for (const [i, leg] of legs.entries())
    carve(wood, leg, { sides: 11, joins: [rump], dim: i % 2 ? 0.5 : 0 })
  // Its rings run along its face, not around its eye.
  carve(wood, head, { sides: 12, joins: [trunk], round: 6, heart: [0, -34] })
  carve(wood, tail, { sides: 8, joins: [trunk], round: 5 })
  for (const [i, ear] of ears.entries())
    carve(wood, ear, {
      ...{ sides: 8, joins: [head], round: 3 },
      ...{ heart: [-4, -8], dim: i ? 0 : 0.45 },
    })
  antlers(wood, head)
  shade(wood, sticks, 0.95)
  tint(wood, OAK)
}

/** Its ribbon and its eyes. */
function trimmed(paint: Mesh) {
  ribbon(paint, trunk[41])
  for (const turn of [0.5, Math.PI - 0.5])
    add(paint, (m) => eye(m, rim(head[6], turn, -0.4).spot), { tone: 'hide0' })
}

/** A bead of dark wood. */
function eye(mesh: Mesh, at: Point) {
  mesh.grid(8, 5, (u, v) => {
    const [a, b] = [u * Math.PI * 2, v * Math.PI]
    const [out, z] = [Math.sin(b), Math.cos(b)]
    const n: Point = [out * Math.cos(a), out * Math.sin(a), z]
    return [at.map((c, axis) => c + n[axis] * 1.5) as Point, n, 0, 0]
  })
}
