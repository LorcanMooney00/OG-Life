import type { Volume } from '../book'
import { apply, type Matrix, type Point } from '../geometry'

/** How much of the lamp the bookcase keeps off the desk right beneath it. */
const CASE = 0.8

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const times = (a: ArrayLike<number>, n: number): Point => [
  a[0] * n,
  a[1] * n,
  a[2] * n,
]
const unit = (a: Point) => times(a, 1 / Math.hypot(...a))
const column = (m: Matrix, i: number) => m.slice(i * 4, i * 4 + 3)

/** A shut book as a plain box: its middle, and half of each of its sides. */
export function boxed(
  { width, height, thick, board, lip }: Volume,
  model: Matrix,
) {
  const half = [width / 2 + lip, height / 2 + lip, thick / 2 + board]
  return {
    middle: apply(model, [0, 0, -thick / 2]),
    sides: half.map((n, i) => times(column(model, i), n)),
  }
}

/**
 * The shadow of a shut book in the air, for `past`: how to find a spot's place
 * across and up the shadow, half the size of it, and how far above the desk
 * the book is, there and towards each side. All of it as seen from the lamp.
 */
export function thrown(
  volume: Volume,
  model: Matrix,
  desk: Matrix,
  lamp: Point,
) {
  const { middle, sides } = boxed(volume, model)
  const [wide, tall, thick] = sides
  const out = column(desk, 2)
  const steep = dot(out, lamp)
  const rise = (way: ArrayLike<number>) => dot(out, way) / steep

  // Turned side-on to the lamp, a book is only as wide as it is thick. So what
  // counts as across it goes from one to the other as it turns.
  const right = unit(cross(tall, lamp))
  const [face, edge] = [dot(right, wide), dot(right, thick)]
  const [w, e] = [times(wide, face), times(thick, edge)]
  const up = unit(cross(lamp, [w[0] + e[0], w[1] + e[1], w[2] + e[2]]))
  const reach = (way: Point) =>
    sides.reduce((sum, side) => sum + Math.abs(dot(way, side)), 0)
  const size = [Math.abs(face) + Math.abs(edge), reach(up)]

  const foot = [0, 1, 2].map((i) => middle[i] - desk[12 + i])
  return [
    ...[...right, -dot(right, middle)],
    ...[...up, -dot(up, middle)],
    ...[...size, rise(foot) + Math.abs(rise(thick)), 0],
    ...[(rise(wide) * face) / size[0] ** 2, rise(tall) / size[1], 0, 0],
  ]
}

export const aloft = `
// What hangs over the desk: the shadow of the book from \`thrown\`, then the
// shade of the bookcase, as how far this spot is behind the lower edge of it.
uniform vec4 aloft[5];

// How much of the lamp gets past the book to this spot on the desk.
float past(vec3 p){
  if (shelter <= 0.) return 1.;
  vec4 here = vec4(p, 1);
  vec2 spot = vec2(dot(aloft[0], here), dot(aloft[1], here)), size = aloft[2].xy;
  // As soft as the shadow map would have it, so the two agree at the landing.
  float far = aloft[2].z + dot(aloft[3].xy, clamp(spot, -size, size));
  float soft = max(far * SHADE_LAMP, SHADE_SHARPEST) * 1.12;
  vec4 edge = clamp(vec4(size + spot, size - spot) / soft, -1., 1.);
  edge *= 1.5 - .5 * edge * edge;
  vec2 hid = .5 * (edge.xy + edge.zw);
  return (1. - hid.x * hid.y) * (1. - ${CASE.toFixed(3)} * exp(min(dot(aloft[4], here), 0.)));
}
`
