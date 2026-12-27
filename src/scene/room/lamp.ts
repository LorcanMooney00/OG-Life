import type { Point } from '../geometry'
import type { Program } from '../program'
import type { Side } from './fold'
import { lookIn } from './looks'
import type { Plan } from './plan'

/** From how far to the right of the corner the board ends on, for a `k` of 1, it is further
 * off, and points and reaches further. In a low window that end would be in the dark. And it
 * hangs so far over all that is on the walls. */
const LONG = 2250
const OVER = 100

/**
 * Where the light of the room comes from, as one of the two walls has it: `at`, and the
 * `spot` on that wall that it points at. It is as far from one wall as from the other, and
 * points as far to either side of the corner. So it is just as light on both sides of that,
 * and every shadow falls towards it and down.
 */
export function lampIn(plan: Plan, side: Side) {
  const { board, bookcase, corner, floor, wall, k } = plan
  const { from, aim, reach, beyond, lamp } = lookIn(plan)
  const out = side === 'books' ? -1 : 1
  const wide = Math.max(k, (board.right - corner) / LONG)
  const top = Math.max(board.top, bookcase.top) - floor
  const [far, high] = [from[0] * wide, Math.max(from[1] * k, top + OVER * k)]
  const at: Point = [corner + out * far, floor + high, wall + far]
  const spot: Point = [corner + out * aim[0] * wide, floor + aim[1] * k, wall]
  const long = Math.hypot(...at.map((n, i) => n - spot[i]))
  const way = at.map((n, i) => (n - spot[i]) / long)
  return { at, spot, way, far: long, reach: reach * wide, beyond, tone: lamp }
}

export function bindLamp(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
  side: Side,
) {
  const lamp = lampIn(plan, side)
  const edge = Math.cos(Math.atan(lamp.reach / lamp.far))
  gl.uniform3fv(at('lampAt'), lamp.at)
  gl.uniform3fv(at('lampWay'), lamp.way)
  gl.uniform3fv(at('lampTone'), lamp.tone)
  const { far, beyond } = lamp
  gl.uniform4f(at('lampCone'), edge, 1 / (1 - edge), far ** 2, beyond)
}

/**
 * The lamp of the room: large, high up, and in front of both walls. By day it is the light
 * of the windows there, which is behind the reader, wherever they look.
 */
export const lamp = `
uniform vec3 lampAt, lampWay; // Where it is, and which way from the spot that it points at.
uniform vec3 lampTone;        // What it gives the wall there.
uniform vec4 lampCone;        // Where its pool ends, how fast, how far off it is, squared, and
                              // what there is of its light outside of that.

vec3 toLamp(vec3 p){ return normalize(lampAt - p); }
// How strong it is there, from 1 where it points at to little far from that.
float pooled(vec3 p){
  vec3 to = lampAt - p;
  float far = dot(to, to), part = clamp((dot(to, lampWay) * inversesqrt(far) - lampCone.x) * lampCone.y, 0., 1.);
  return lampCone.z / far * mix(lampCone.w, 1., part * part * (3. - 2. * part));
}
// Its light on a spot that faces that way, with nothing in between: how much of it there
// is, and what of that such a spot takes.
float lampThere(vec3 p){ return pooled(p) / lampWay.z; }
vec3 lampOn(vec3 n, vec3 way, float there){ return lampTone * (there * max(dot(n, way), 0.)); }
vec3 lamplit(vec3 p, vec3 n){ return lampOn(n, toLamp(p), lampThere(p)); }
`
