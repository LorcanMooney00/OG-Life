import type { Stage } from '../renderer'
import { placesOf, type Place, type Spot } from './outline'

/** How much of a moulding there is in a row of the picture, and how many dots long that
 * is: two for the smallest dot that one ever sees on a screen. */
export const SPAN = 128
const DOTS = 512
/** So many spots are looked at for each dot. */
const PARTS = 4

/** What one sees of an outline from in front, at so far across: which way it faces, how
 * open it is and how far out. Beyond its ends the flat wood goes on as it is there. */
export function seenAt(places: Place[], across: number) {
  const end = across < places[0].at[0] ? places[0] : places.at(-1)!
  let seen = [0, 1, 1, end.at[1]]
  let out = -Infinity
  for (let i = 1; i < places.length; i++) {
    const [p, q] = [places[i - 1], places[i]]
    const wide = q.at[0] - p.at[0]
    if (!wide) continue
    const t = (across - p.at[0]) / wide
    if (t < 0 || t > 1) continue
    const z = p.at[1] + (q.at[1] - p.at[1]) * t
    if (z < out) continue
    out = z
    const mix = (a: number, b: number) => a + (b - a) * t
    seen = [
      mix(p.way[0], q.way[0]),
      mix(p.way[1], q.way[1]),
      ...[mix(p.open, q.open), z],
    ]
  }
  return seen
}

/**
 * How mouldings look whose lines are thinner than a dot: which way they face on average,
 * how open they are and how far out, for every width that a dot can have. Each has a row
 * of its own, which begins at `from`. Without that a line would come and go while the
 * reader walks, as it falls on a dot or between two.
 */
export function sectionsOf(
  { gl }: Stage,
  rows: { outline: Spot[]; soft: number; from: number }[],
) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
  const steps = Math.log2(DOTS) + 1
  gl.texStorage3D(
    gl.TEXTURE_2D_ARRAY,
    ...([steps, gl.RGBA16F, DOTS, 1, rows.length] as const),
  )
  rows.forEach(({ outline, soft, from }, row) => {
    const places = placesOf(outline, soft)
    let dots = Array.from({ length: DOTS }, (_, i) => {
      const sum = [0, 0, 0, 0]
      for (let part = 0; part < PARTS; part++) {
        const at = (i + (part + 0.5) / PARTS) / DOTS
        seenAt(places, from + SPAN * at).forEach(
          (n, j) => (sum[j] += n / PARTS),
        )
      }
      return sum
    })
    for (let step = 0; step < steps; step++) {
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        ...([step, 0, 0, row, dots.length, 1, 1] as const),
        ...([gl.RGBA, gl.FLOAT] as const),
        new Float32Array(dots.flat()),
      )
      dots = Array.from({ length: dots.length / 2 }, (_, i) =>
        dots[2 * i].map((n, j) => (n + dots[2 * i + 1][j]) / 2),
      )
    }
  })
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, value)
  return texture
}
