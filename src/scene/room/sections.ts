import { mix } from '../easing'
import type { Stage } from '../renderer'
import { placesOf, type Place, type Spot } from './outline'

/** How much of a moulding there is in a row of the picture, and how many dots long that
 * is. They are few, as from close the shape itself is there. */
export const SPAN = 128
const DOTS = 512
/** So many spots are looked at for each dot. */
const PARTS = 4

/** Adds a part of what one sees of an outline from in front, at so far across: which way
 * it faces and how open it is. It is asked for thousands of times, so it makes no lists. */
function addSeen(sum: number[], places: Place[], across: number, part: number) {
  let x = 0
  let y = 1
  let open = 1
  let out = -Infinity
  for (let i = 1; i < places.length; i++) {
    const p = places[i - 1]
    const q = places[i]
    const wide = q.at[0] - p.at[0]
    if (!wide) continue
    const t = (across - p.at[0]) / wide
    if (t < 0 || t > 1) continue
    const z = mix(p.at[1], q.at[1], t)
    if (z < out) continue
    out = z
    x = mix(p.way[0], q.way[0], t)
    y = mix(p.way[1], q.way[1], t)
    open = mix(p.open, q.open, t)
  }
  sum[0] += x * part
  sum[1] += y * part
  sum[2] += open * part
}

/**
 * How mouldings look from far away, where their lines are thinner than a dot: which way
 * they face on average and how open they are, for every width that a dot can have. Each
 * has a row of its own, which begins at `from`. Without that a line would come and go
 * while the reader walks, as it falls on a dot or between two.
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
      const sum = [0, 0, 0]
      for (let part = 0; part < PARTS; part++) {
        const at = (i + (part + 0.5) / PARTS) / DOTS
        addSeen(sum, places, from + SPAN * at, 1 / PARTS)
      }
      return sum
    })
    for (let step = 0; step < steps; step++) {
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        ...([step, 0, 0, row, dots.length, 1, 1] as const),
        ...([gl.RGBA, gl.FLOAT] as const),
        new Float32Array(dots.flatMap((dot) => [...dot, 1])),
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
