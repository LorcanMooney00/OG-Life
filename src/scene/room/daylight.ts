import type { Program } from '../program'
import type { Side } from './fold'
import { lookIn } from './looks'
import type { Plan } from './plan'

/**
 * The low sun of a winter's day comes through a window behind the reader, on the right of
 * whoever stands before the board. For each step that its light goes to the wall with the
 * books it goes as far to the one with the board, and falls so far.
 */
const FALLS = 0.3
/** The windows: how wide and high a pane is, how many there are beside each other and one
 * over the other, how wide the bars are, and how soft all of it is, as light is from so far.
 * One of the columns is the wall between two windows. */
const PANE = [225, 262]
const MANY = [6, 3]
const BETWEEN = 2
const BAR = 34
const SOFT = 46
/** Where the light of the first one begins: so far to the left of the corner, and so far over
 * the floor there. So it lies on both walls between the bookcase and the board, and that of
 * the other one over the board, but none of it on what is written. */
const LEFT = 232
const OVER = 700

/** Hands a shader where the sun comes in. In the evening it does not. */
export function bindDaylight(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
  side: Side,
) {
  const { corner, floor, wall, k } = plan
  const long = Math.hypot(1, FALLS, 1)
  const out = side === 'books' ? -1 : 1
  // Two directions that the light goes straight along: what is on one line of them is in the
  // same place of the window. They are told in the measure of either wall.
  const u = [1 / k, 0, out / -k]
  const v = [
    side === 'books' ? 0 : -FALLS / k,
    1 / k,
    side === 'books' ? -FALLS / k : 0,
  ]
  const middle = [corner, floor, wall]
  const from = (way: number[]) =>
    way.reduce((sum, n, i) => sum - n * middle[i], 0)
  gl.uniform3f(at('sunWay'), out / long, FALLS / long, 1 / long)
  gl.uniform4f(at('sunAcross'), u[0], u[1], u[2], from(u) + LEFT)
  gl.uniform4f(at('sunUp'), v[0], v[1], v[2], from(v) - OVER)
  gl.uniform3fv(at('sunTone'), lookIn(plan).sun)
}

const n = (value: number) => value.toFixed(4)

/**
 * The sun, which comes through a window behind the reader. One sees its panes on the walls, as
 * soft as light is from so far. None of it lies on what is written.
 */
export const daylight = `
uniform vec3 sunWay;             // Which way it is.
uniform vec4 sunAcross, sunUp;   // Where in the window its light came through, for a spot.
uniform vec3 sunTone;

const float SOFT = ${n(SOFT)};
const vec2 PANE = vec2(${PANE.map(n).join(', ')}), NEXT = PANE + ${n(BAR)};
const vec2 MANY = vec2(${MANY.map(n).join(', ')}), WINDOW = PANE + NEXT * (MANY - 1.);
vec3 sunny(vec3 p, vec3 n){
  if (sunTone.r <= 0.) return vec3(0);
  vec2 at_ = vec2(dot(sunAcross, vec4(p, 1)), dot(sunUp, vec4(p, 1)));
  // Most of the wall is out of its way.
  if (any(greaterThan(abs(at_ - .5 * WINDOW), .5 * WINDOW + SOFT))) return vec3(0);
  // One pane is like the next.
  vec2 in_ = clamp(floor((at_ + .5 * ${n(BAR)}) / NEXT), vec2(0), MANY - 1.);
  if (in_.x == ${n(BETWEEN)}) return vec3(0);
  at_ -= in_ * NEXT;
  vec2 part = smoothstep(-SOFT, SOFT, at_) * (1. - smoothstep(PANE - SOFT, PANE + SOFT, at_));
  return sunTone * (part.x * part.y * max(dot(n, sunWay), 0.) / sunWay.z);
}
`
