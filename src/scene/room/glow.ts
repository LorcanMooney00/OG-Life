import { isChristmas } from '../../lib/season'
import type { Point } from '../geometry'
import type { Program } from '../program'
import { flat, type Side } from './fold'
import { lookIn } from './looks'
import type { Plan } from './plan'

/** They are this far before the wall and beyond the sides of the bookcase, from the
 * lowest garland to the topmost, over the foot of that. */
const BEFORE = 283
const BEYOND = 42
const FROM = 540
const TO = 1876

export function bindGlow(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
  side: Side,
) {
  const { bookcase, wall } = plan
  const { glow } = lookIn(plan)
  const k = plan.k * plan.size
  const [low, high] = [FROM, TO].map((n) => bookcase.foot + n * k)
  const line = [bookcase.right + BEYOND * k, 0, wall + BEFORE * k] as Point
  // Around the corner they shine on the other wall from further off.
  const [across, , out] = flat(plan, side, line)
  gl.uniform3fv(at('glowTone'), isChristmas(new Date()) ? glow : [0, 0, 0])
  gl.uniform4f(at('glowAt'), across, low, high, out)
  gl.uniform1f(at('glowNear'), BEFORE * k)
}

/**
 * What the fairy lights at Christmas give the wall on both sides of the bookcase. There
 * are so many of them that they count as one upright line of light.
 */
export const glow = `
uniform vec4 glowAt;    // How far across it is, from where to where up, and how far out.
uniform vec3 glowTone;
uniform float glowNear; // How far it is from the wall.

// How much of it there is, across and to the front, and what of that a spot takes which
// faces that way.
vec2 glowThere(vec3 p){
  vec2 to = vec2(glowAt.x - abs(p.x), glowAt.w - p.z), ends = vec2(p.y - glowAt.y, glowAt.z - p.y);
  float far = dot(to, to) + 1.;
  ends *= inversesqrt(ends * ends + far);
  return vec2(to.x * sign(p.x), to.y) * (glowNear / far * .5 * (ends.x + ends.y));
}
vec3 glowOn(vec3 n, vec2 there){ return glowTone * max(dot(n.xz, there), 0.); }
vec3 glowing(vec3 p, vec3 n){ return glowTone.r > 0. ? glowOn(n, glowThere(p)) : vec3(0); }
`
