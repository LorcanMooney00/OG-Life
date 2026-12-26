import { Mesh, place, STRIDE } from '../../geometry'
import type { Plan } from '../../room/plan'
import { move } from '../../things/shapes'
import { LEDGE } from '../ledge'
import { lyingOn, shapes, type Name } from '../lying'
import { cap, CAP } from './cap'
import { eraser } from './eraser'
import { BARE, LONG, marker } from './marker'

/** What each of them is. A pen is this long, and its print has rolled up so far, in
 * degrees. */
const things: Record<
  Name,
  { make: () => Mesh; long?: number; rolled?: number }
> = {
  blue: { make: () => marker('blue'), long: BARE, rolled: 4 },
  cap: { make: () => alone('blue', 0.2), long: CAP },
  green: { make: () => marker('green', 0.17), long: LONG, rolled: 10 },
  red: { make: () => marker('red', 0.03), long: LONG, rolled: 160 },
  eraser: { make: eraser },
  black: { make: () => marker('black', 0.26), long: LONG, rolled: -8 },
}

function alone(ink: 'blue', turn: number) {
  const mesh = new Mesh()
  cap(mesh, ink, { at: 0, turn, isHollow: true })
  return mesh
}

/** One of them as it lies on something flat, with its middle over 0. The thicker end of
 * a pen is a little higher up. */
function make(name: Name) {
  const { make, long, rolled = 0 } = things[name]
  const mesh = make()
  if (!long) return mesh
  const { data } = mesh
  const { thick, wider } = shapes[name]
  const lean = (Math.atan(wider) * 180) / Math.PI
  for (let i = 0; i < data.length; i += STRIDE) data[i] -= long / 2
  move(data, 0, place([0, thick, 0], 1, 0, -rolled, lean))
  return mesh
}

export type Things = Record<Name, Mesh>

/** All that can be there. It takes a moment to make, so it is done once. */
export const makeThings = () =>
  Object.fromEntries(
    Object.keys(things).map((name) => [name, make(name as Name)]),
  ) as Things

/** What there is of them, where it lies: all the pens, and the eraser, which is of other
 * stuff. */
export function laidOn(plan: Plan, made: Things) {
  const { foot, front } = plan.board
  const [pens, block] = [new Mesh(), new Mesh()]
  for (const { name, x, z, turn } of lyingOn(plan)) {
    const all = name === 'eraser' ? block : pens
    const start = all.data.length
    all.join(made[name])
    move(all.data, start, place([x, foot + LEDGE.top, front + z], 1, turn))
  }
  return { pens, eraser: block }
}
