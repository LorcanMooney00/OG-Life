import { STRIDE, type Mesh, type Point } from '../../../geometry'
import { clamp } from '../../../easing'
import { columnOf } from './colours'

/** A light in the cabin, or an opening that its light comes out of. */
export type Light = {
  at: Point
  bright: number
  /** How far off it is half as bright. */
  near: number
  /** Which way an opening faces. */
  way?: Point
}
/** Something round that keeps the light off what is behind it. */
export type Blob = { at: Point; r: number }

export type Where = {
  lights: Light[]
  blobs?: Blob[]
  /** Light that is all over the room, thrown back by its walls. */
  room?: number
  /** How much of the cold light of the evening gets to a spot. */
  cold?: (x: number, z: number) => number
  /** What it gives everything in place of its own way of facing, or half of it,
   * so that the lamp over the shelf leaves it alone. */
  facing: Point
  /** How much of its own way it keeps, for that lamp. */
  keeps?: number
}

/** Where the cold light comes from: high on the left. */
const MOON: Point = [-0.25, 0.82, 0.51]

/** Snow is deep blue in the shade, and nearly white where that light meets it. These are
 * as exact as a mesh keeps them, to find them in there. */
const [shade, snow, frost] = (['shade', 'snow', 'frost'] as const).map((name) =>
  Math.fround(columnOf(name)),
)

/** The brightest that any of them makes a thing. */
const MOST = 16

/** How much of a light gets past everything that stands in between: from a spot,
 * this far to the light. */
function past(blobs: Blob[], spot: Point, dx: number, dy: number, dz: number) {
  let through = 1
  const all = dx * dx + dy * dy + dz * dz
  for (const { at, r } of blobs) {
    const ex = at[0] - spot[0]
    const ey = at[1] - spot[1]
    const ez = at[2] - spot[2]
    const t = Math.min(0.9, (ex * dx + ey * dy + ez * dz) / all)
    if (t < 0.06) continue
    const [ox, oy, oz] = [ex - dx * t, ey - dy * t, ez - dz * t]
    const off = Math.sqrt(ox * ox + oy * oy + oz * oz) / r
    // Soft at its edge, as a fire is no small light.
    const s = clamp((off - 0.45) / 0.85)
    through *= 0.18 + 0.82 * s * s * (3 - 2 * s)
  }
  return through
}

/** The warm light on a spot that faces this way. */
function warmth(
  { lights, blobs = [], room = 0 }: Where,
  spot: Point,
  nx: number,
  ny: number,
  nz: number,
) {
  let warm = room
  for (const { at, bright, near, way } of lights) {
    const x = at[0] - spot[0]
    const y = at[1] - spot[1]
    const z = at[2] - spot[2]
    const ahead = way ? -(way[0] * x + way[1] * y + way[2] * z) : 1
    if (ahead <= 0) continue
    const square = x * x + y * y + z * z
    let less = 1 + square / (near * near)
    // An opening shines most straight ahead, and not as far.
    if (way) less *= less
    // Too little to be seen.
    if (bright < 0.004 * less) continue
    const far = Math.sqrt(square) || 1
    let much = ((nx * x + ny * y + nz * z) / far + 0.2) / 1.2
    if (much <= 0) continue
    if (way) much *= ahead / far
    much *= bright / less
    warm +=
      much > 0.03 && blobs.length ? much * past(blobs, spot, x, y, z) : much
  }
  // Less and less more, or the stones around the fire would burn out.
  return warm / (1 + warm / MOST)
}

/**
 * Works out the light at every corner of a mesh from `start` on, once, as only the lamp over the
 * shelf lights anything by itself. It ends up as how lit a colour is, from the
 * cold to the fire, and how bright that is.
 */
export function light(mesh: Mesh, where: Where, start = 0) {
  const { cold, facing, keeps = 0 } = where
  const { data } = mesh
  const spot: Point = [0, 0, 0]
  for (let i = start; i < data.length; i += STRIDE) {
    spot[0] = data[i]
    spot[1] = data[i + 1]
    spot[2] = data[i + 2]
    const nx = data[i + 3]
    const ny = data[i + 4]
    const nz = data[i + 5]
    if (!data[i + 7]) {
      const warm = warmth(where, spot, nx, ny, nz)
      const moon = Math.max(0, nx * MOON[0] + ny * MOON[1] + nz * MOON[2])
      const cool = cold
        ? cold(spot[0], spot[2]) * (0.27 + 1.1 * moon * moon)
        : 0
      if (data[i + 6] === snow)
        data[i + 6] =
          shade + (frost - shade) * clamp((moon * data[i + 8] - 0.4) * 1.5)
      // Either cold or warm for the most part, as half of each looks pink.
      const share = warm / (warm + 0.8 * cool + 0.001)
      data[i + 7] = share * share * (3 - 2 * share)
      data[i + 8] *= warm + cool
    }
    // Not up to its edges, where the picture begins again.
    data[i + 7] = 0.07 + 0.86 * data[i + 7]
    data[i + 3] = facing[0] + (nx - facing[0]) * keeps
    data[i + 4] = facing[1] + (ny - facing[1]) * keeps
    data[i + 5] = facing[2] + (nz - facing[2]) * keeps
  }
  return mesh
}
