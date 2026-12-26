import { Mesh, STRIDE } from '../geometry'
import type { Block, Plan } from '../room/plan'
import { frame, strip, walnutPlaces } from './frame'
import { ledge, ledgeEnds } from './rail'
import { DEEP } from './shapes'
import { sleeves } from './sleeves'

/** The board that everything is worked out for once. */
const SIDE = 400
const small: Block = { left: 0, right: SIDE, foot: 0, top: SIDE, front: 0 }

/** All that there is of walnut and of brass around a small board. */
export function made() {
  const [walnut, brass] = [new Mesh(), new Mesh()]
  const cut = walnutPlaces()
  strip(brass, small)
  sleeves(brass, small, cut)
  frame(walnut, small, cut)
  ledge(walnut, small)
  ledgeEnds(brass, small)
  return { walnut, brass }
}

/**
 * The same around the board as large as it is now. Only what goes from corner to corner
 * gets longer: each half goes along with its own edge of the board, and what is at the
 * wall with that.
 */
export function drawnApart(mesh: Mesh, { board, wall }: Plan) {
  const { left, right, top, foot, front } = board
  const wide = new Mesh()
  wide.corners = mesh.corners
  const data = (wide.data = mesh.data.slice())
  for (let i = 0; i < data.length; i += STRIDE) {
    data[i] += data[i] < SIDE / 2 ? left : right - SIDE
    data[i + 1] += data[i + 1] < SIDE / 2 ? foot : top - SIDE
    data[i + 2] = data[i + 2] < -DEEP / 2 ? wall : data[i + 2] + front
  }
  return wide
}
