import { Mesh, STRIDE, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import { add, type Part } from '../shapes'
import { antlers } from './reindeer/antlers'
import { carve } from './reindeer/carve'
import { birchArt } from './reindeer/grain'
import { rim } from './reindeer/limb'
import { ribbon } from './reindeer/ribbon'
import { ears, head, legs, tail, trunk } from './reindeer/shape'
import { lamp, shade, type Stick } from './shade'

/** What of it keeps the light off the rest: its trunk, its neck and its legs. */
const sticks: Stick[] = [
  { from: [-34, 121, 0], to: [52, 122, 0], radius: 15 },
  { from: [-46, 134, 0], to: [-66, 178, 0], radius: 8 },
  ...legs.map((leg) => ({ from: leg[4].at, to: leg.at(-6)!.at, radius: 4 })),
]

/** A reindeer carved from pale birch, with a ribbon around its neck. */
export function reindeer(): Part[] {
  const wood = new Mesh()
  // Only what is near to where they meet.
  const thighs = legs.map((leg) => leg.slice(0, 11))
  const rump = trunk.slice(8)
  carve(wood, trunk, { sides: 22, joins: [...thighs, head, tail] })
  for (const leg of legs) carve(wood, leg, { sides: 11, joins: [rump] })
  carve(wood, head, { sides: 12, joins: [trunk], round: 6 })
  carve(wood, tail, { sides: 8, joins: [trunk], round: 5 })
  for (const ear of ears)
    carve(wood, ear, { sides: 8, joins: [head], round: 3, heart: [-4, -8] })
  antlers(wood, head)
  shade(wood, sticks, 0.95)
  lamp(wood)
  stand(wood)
  const paint = new Mesh()
  ribbon(paint, trunk[41])
  for (const turn of [0.5, Math.PI - 0.5])
    add(paint, (m) => eye(m, rim(head[6], turn, -0.4).spot), { tone: 'hide0' })
  return [
    { mesh: wood, kind: BRICK, art: birchArt },
    { mesh: paint, kind: BRICK, art: 'tones' },
  ]
}

/** Darkens its hoofs down to the shelf, or it would seem to float. */
function stand({ data }: Mesh) {
  for (let i = 0; i < data.length; i += STRIDE)
    data[i + 8] *= Math.min(1, 0.35 + data[i + 1] / 14)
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
