import type { Program } from '../program'
import { lookIn } from './looks'
import type { Plan } from './plan'

export function bindSky(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const { sky, higher, above, floor } = lookIn(plan)
  gl.uniform3fv(at('skyTone'), sky)
  gl.uniform3fv(at('skyAbove'), above)
  gl.uniform3fv(at('floorTone'), floor)
  gl.uniform3f(at('skyUp'), plan.floor, 1 / (1000 * plan.k), higher)
}

/** The soft light of the room: what comes from above and from all around, and what the
 * floor throws back, on a spot that is so open to each of them. */
export const sky = `
uniform vec3 skyTone, skyAbove; // On the wall, and how much more on what faces up.
uniform vec3 floorTone;         // What the floor throws back.
uniform vec3 skyUp;             // Where the floor is, one by 1000, and how much more up there.

vec3 soft(vec3 p, vec3 n, vec2 open){
  float high = max(p.y - skyUp.x, 0.) * skyUp.y;
  vec3 room = skyTone * ((1. + skyUp.z * high) * (1. + n.y * mix(vec3(1), skyAbove, step(0., n.y))));
  return room * open.x + floorTone * (open.y * (1. - high * inversesqrt(high * high + 12.2)) * (1. - n.y));
}
vec3 soft(vec3 p, vec3 n){ return soft(p, n, vec2(1)); }
`
