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

// How much there is of each, and what of that a spot takes which faces that way.
vec2 softThere(vec3 p){
  float high = max(p.y - skyUp.x, 0.) * skyUp.y;
  return vec2(1. + skyUp.z * high, 1. - high * inversesqrt(high * high + 12.2));
}
vec3 softOn(vec3 n, vec2 there){
  return skyTone * (there.x * (1. + n.y * mix(vec3(1), skyAbove, step(0., n.y)))) + floorTone * (there.y * (1. - n.y));
}
vec3 soft(vec3 p, vec3 n, vec2 open){ return softOn(n, softThere(p) * open); }
vec3 soft(vec3 p, vec3 n){ return soft(p, n, vec2(1)); }
`
