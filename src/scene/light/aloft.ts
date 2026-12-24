import type { Volume } from '../book'
import { apply, type Matrix, type Point } from '../geometry'
import type { Box } from './shadow'

// What stands between the light and the desk: a book, in the air or lying on
// it, and the bookcase until it has slid away. How much each takes, from 0 to 1.
/** The soft light of the room, in a wide shade around a book lying there. */
const AROUND = 0.72
/** And in the thin dark line right where the two touch. */
const TOUCH = 0.45
/** The lamp and the room, right beneath the bookcase. */
const CASE = { lamp: 0.85, room: 0.7 }
/** How far out from the bookcase its shade reaches, for its height. */
const SPREAD = 0.3
/** How high a book can be, in the units of the page, before that line is gone. */
const CLOSE = 30
/**
 * From this high its shadow lands half as far to the side as it should. Light
 * that slanted would throw it right out of the picture on a phone.
 */
const STEEPER = 1000
/** And past this it hardly gets any softer, so it can still be told apart. */
const SOFTEST = 700
/** The corners of a real book are rounded, so it throws this much less. */
const ROUNDED = 0.7

type Vector = ArrayLike<number>
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vector, b: Vector): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const times = (a: Vector, n: number): Point => [a[0] * n, a[1] * n, a[2] * n]
const unit = (a: Point) => times(a, 1 / Math.hypot(...a))
const column = (m: Matrix, i: number) => m.slice(i * 4, i * 4 + 3)
/** How far along `way` a spot is from `start`, as four numbers for a shader. */
const from = (start: Vector, way: Vector) => [
  ...times(way, 1),
  -dot(way, start),
]

/** A shut book as a plain box: its middle, and half of each of its sides. */
function boxed(
  { width, height, thick, board, lip }: Volume,
  model: Matrix,
  desk: Matrix,
) {
  const middle = apply(model, [0, 0, -thick / 2])
  const sides = [width / 2 + lip, height / 2 + lip, thick / 2 + board].map(
    (n, i) => times(column(model, i), n),
  )
  /** How far the box reaches from its middle, in one direction. */
  const reach = (way: Vector) =>
    sides.reduce((sum, side) => sum + Math.abs(dot(way, side)), 0)
  const out = column(desk, 2)
  const high = dot(out, middle) - dot(out, desk.slice(12))
  return { middle, sides, reach, out, high }
}

/**
 * The shadow a shut book throws on the desk, for `past`. How to find a spot's
 * place across it and up it, half its size that way, then how far the lamp's
 * light has come from the book, in the middle and more towards each side.
 */
export function thrown(
  volume: Volume,
  model: Matrix,
  desk: Matrix,
  lamp: Point,
) {
  const { middle, sides, reach, out, high } = boxed(volume, model, desk)
  const [wide, tall, thick] = sides
  const steep = dot(out, lamp)
  // Side-on to the lamp a book is only as wide as it is thick. So what counts
  // as across it goes over from one to the other as it turns.
  const right = unit(cross(tall, lamp))
  const [face, edge] = [dot(right, wide), dot(right, thick)]
  const across = times(wide, face).map((n, i) => n + thick[i] * edge)
  const up = unit(cross(lamp, across))
  const size = [reach(right) - ROUNDED, reach(up) - ROUNDED]
  const aside = high / (1 + (STEEPER / high) ** 2)
  const spot = middle.map((n, i) => n + aside * (lamp[i] / steep - out[i]))
  const far = (high + Math.abs(dot(out, thick))) / steep
  const soft = 1 / Math.hypot(1, far / SOFTEST)
  return [
    ...from(spot, right),
    ...from(spot, up),
    ...[...size, far * soft, 0],
    (dot(out, wide) * face * soft) / size[0] ** 2 / steep,
    (dot(out, tall) * soft) / size[1] / steep,
    ...[0, 0],
  ]
}

/**
 * The soft shade around a book on the desk, or as far above it as this one is,
 * for `roomy`. How to find a spot's place from the middle of the book, half the
 * size of the book, then how wide the shade is and that thin line, and how dark.
 */
export function resting(volume: Volume, model: Matrix, desk: Matrix) {
  const { middle, reach, out, high } = boxed(volume, model, desk)
  const [x, y] = [column(desk, 0), column(desk, 1)]
  const [w, h] = [reach(x), reach(y)]
  const above = Math.max(0, high - reach(out))
  const top = above + 2 * reach(out)
  const hidden = (volume.near * w * h) / (w * h + above * above)
  return [
    ...from(middle, x),
    ...from(middle, y),
    ...[w, h, top ** 2, 0.02 * top ** 2],
    ...[AROUND * hidden, TOUCH * hidden * Math.exp(-above / CLOSE)],
    // The higher it is, the less a spot far off to the side sees of it.
    ...[above / (w * h), 0],
  ]
}

/**
 * The shade beneath the bookcase, moved this far from its place: how far behind
 * its lower edge a spot on the desk is, as the reader sees it. `much` is 1 for
 * all of it.
 */
export function beneath(
  [low, high]: Box,
  shift: Point,
  desk: Matrix,
  eye: number,
  much: number,
) {
  const y = low[1] + shift[1]
  // Once it is above the reader, its underside shows as far as the back.
  const z = (y < 0 ? high : low)[2] + shift[2]
  const out = column(desk, 2)
  const above = dot(out, [0, y, z]) - dot(out, desk.slice(12))
  const way = times(unit([0, eye - z, y]), 1 / (SPREAD * above))
  return [...from([0, y, z], way), much, 0, 0, 0]
}
/** The same once the bookcase has gone. */
export const gone = Array<number>(8).fill(0)

export const aloft = `
// From \`thrown\`, \`resting\` and \`beneath\`, in that order. All zero for the
// bookcase itself, which has nothing over it.
uniform vec4 aloft[10];
bool isDesk(){ return aloft[6].z > 0.; }

// How deep in the shade of the bookcase a spot is: wide and soft, and darkest
// right at its edge. Most of the time the case is gone, and this is skipped.
float under(vec4 here){
  if (aloft[9].x <= 0.) return 0.;
  vec2 near = exp(min(dot(aloft[8], here), 0.) * vec2(1., 7.));
  return aloft[9].x * dot(near, vec2(.65, .35));
}

// How much of the lamp gets past them both to this spot on the desk.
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
  return (1. - hid.x * hid.y) * (1. - ${CASE.lamp.toFixed(3)} * under(here));
}

// How much of the room's soft light does.
float roomy(vec3 p){
  vec4 here = vec4(p, 1);
  vec2 spot = abs(vec2(dot(aloft[4], here), dot(aloft[5], here))) - aloft[6].xy;
  float far = length(max(spot, 0.)) + min(max(spot.x, spot.y), 0.);
  far *= 1. + aloft[7].z * abs(far);
  vec2 shade = .5 - .5 * far * inversesqrt(far * far + aloft[6].zw);
  return max(1. - dot(shade, aloft[7].xy), 0.) * (1. - ${CASE.room.toFixed(3)} * under(here));
}
`
