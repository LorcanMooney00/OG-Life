import { isChristmas } from '../../lib/season'
import type { Program } from '../program'
import { lookIn } from './looks'
import type { Plan } from './plan'

/** They are this far before the wall and beyond the sides of the bookcase, from the
 * lowest garland to the topmost, over the floor. */
const BEFORE = 283
const BEYOND = 42
const FROM = 1240
const TO = 2576

export function bindGlow(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const { bookcase, floor, wall, k } = plan
  const { glow } = lookIn(plan)
  const [low, high] = [FROM, TO].map((n) => floor + n * k)
  const across = bookcase.right + BEYOND * k
  gl.uniform3fv(at('glowTone'), isChristmas(new Date()) ? glow : [0, 0, 0])
  gl.uniform4f(at('glowAt'), across, low, high, wall + BEFORE * k)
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

vec3 glowing(vec3 p, vec3 n){
  if (glowTone.r <= 0.) return vec3(0);
  vec2 to = vec2(glowAt.x - abs(p.x), glowAt.w - p.z), ends = vec2(p.y - glowAt.y, glowAt.z - p.y);
  float far = dot(to, to) + 1.;
  ends *= inversesqrt(ends * ends + far);
  return glowTone * (glowNear * max(dot(vec2(n.x * sign(p.x), n.z), to), 0.) / far * .5 * (ends.x + ends.y));
}
`
