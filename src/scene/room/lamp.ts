import type { Program } from '../program'
import { SIZE } from '../size'
import { lookIn } from './looks'
import type { Plan } from './plan'

/** Where it is: from the right side of the bookcase, over the floor, and before the
 * wall. So the shadow on the wall between the two is the same on every screen. */
const PLACE = [-2890, 5654, 6651]
/** How far across the bookcase goes on a phone, in its own units. */
const NARROW = 691

/** Where the lamp is, and where on the wall it points, with a bookcase that is so large
 * there. */
export function lampIn(plan: Plan, size = SIZE) {
  const { bookcase, floor, wall, k } = plan
  const { aim, reach, longer, lamp } = lookIn(plan)
  const more = Math.max(0, bookcase.right / size - NARROW * k)
  const from = [bookcase.right, floor, wall]
  const at = from.map((n, i) => n + PLACE[i] * k)
  const spot = from.map((n, i) => n + (aim[i] ?? 0) * k)
  spot[0] -= longer.aim * more
  const far = Math.hypot(...at.map((n, i) => n - spot[i]))
  const way = at.map((n, i) => (n - spot[i]) / far)
  return {
    at,
    spot,
    way,
    far,
    reach: reach * k + longer.reach * more,
    tone: lamp,
  }
}

export function bindLamp(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const lamp = lampIn(plan)
  const edge = Math.cos(Math.atan(lamp.reach / lamp.far))
  gl.uniform3fv(at('lampAt'), lamp.at)
  gl.uniform3fv(at('lampWay'), lamp.way)
  gl.uniform3fv(at('lampTone'), lamp.tone)
  gl.uniform3f(at('lampCone'), edge, 1 / (1 - edge), lamp.far ** 2)
}

/**
 * The lamp of the room: large and warm, high on the left, in front. It stays where it is
 * while the reader walks past. In the evening it points at the bookcase, and by day at
 * the wall beside that.
 */
export const lamp = `
uniform vec3 lampAt, lampWay; // Where it is, and which way from the spot that it points at.
uniform vec3 lampTone;        // What it gives the wall there.
uniform vec3 lampCone;        // Where its light ends, how fast, and how far off it is, squared.

vec3 toLamp(vec3 p){ return normalize(lampAt - p); }
// How strong it is there, from 1 where it points at to 0 far from that.
float pooled(vec3 p){
  vec3 to = lampAt - p;
  float far = dot(to, to), part = clamp((dot(to, lampWay) * inversesqrt(far) - lampCone.x) * lampCone.y, 0., 1.);
  return lampCone.z / far * part * part * (3. - 2. * part);
}
// Its light on a spot that faces that way, with nothing in between: how much of it there
// is, and what of that such a spot takes.
float lampThere(vec3 p){ return pooled(p) / lampWay.z; }
vec3 lampOn(vec3 n, vec3 way, float there){ return lampTone * (there * max(dot(n, way), 0.)); }
vec3 lamplit(vec3 p, vec3 n){ return lampOn(n, toLamp(p), lampThere(p)); }
`
