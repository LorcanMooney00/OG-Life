import type { Point } from '../geometry'

/** How far off the lamp hangs, as a part of how wide its pool of light is. */
const AWAY = 2
/** What is left of its light a long way outside the pool. */
const OUTSIDE = 0.13

/**
 * Where the lamp hangs so that the middle of its pool lands at `pool`, with
 * whatever it lights this far back.
 */
export function hang(way: Point, [x, y, wide]: Point, depth: number): Point {
  const far = wide * AWAY
  return [x + way[0] * far, y + way[1] * far, way[2] * far - depth]
}

/**
 * The lamp: which way it is from any spot, and how much of its light gets
 * there. Everything that is lit or shines asks here, so it all agrees. Only the
 * shadow map keeps to the one direction in `lamp`.
 *
 * Needs the uniforms `lamp`, `pool` and `settle`.
 */
export const lamp = `
uniform vec3 hung; // Where it hangs.
uniform vec2 form; // How much less tall than wide its pool is, then its own size.

// The finished page has light from one direction only, so it is even all over.
vec3 toward(vec3 p){ return normalize(mix(normalize(hung - p), lamp, settle)); }

// About 1 in the middle of its pool of light, more towards the lamp, and hardly
// any far outside.
float pooling(vec3 p){
  vec3 to = hung - p;
  vec2 away = (p.xy - pool.xy) / pool.z * vec2(1, 1. + form.x);
  // Coming closer to a large lamp makes less of a difference than to a small one.
  float far = pool.z * pool.z * ${(AWAY * AWAY).toFixed(3)};
  float near = far * (1. + form.y) / (dot(to, to) + far * form.y);
  return mix(near * mix(${OUTSIDE.toFixed(3)}, 1., exp(-dot(away, away))), 1., settle);
}
`
