import { mix } from '../easing'
import type { Point } from '../geometry'
import type { Program } from '../program'

/**
 * What is different about the bookcase for a reader who has stepped back and sees it on
 * the wall, in the light of the room. Right before it there is none of all this.
 */
export type Apart = {
  /** How much of it one sees: from 0 at the shelf to 1 in the room. */
  part: number
  /** Where the front of the bookcase is, and how far it is from there to its back. */
  front: number
  deep: number
  /** Where its middle is, and how far from there its ends are. */
  ends: [middle: number, far: number]
  /** How much less of the room's soft light there is at the back, and what the fairy
   * lights give it at Christmas. */
  shut: number
  cosy: Point
  /** The room as polish shows it. */
  gleam: Point
  /** What is left of the colour of the wood, on the front and at the back. */
  walnut: Point
  rear: Point
}
const NONE: Apart = {
  ...{ part: 0, front: 0, deep: 1, ends: [0, 1e6] },
  ...{ shut: 0, cosy: [0, 0, 0] },
  ...{ gleam: [0, 0, 0], walnut: [1, 1, 1], rear: [1, 1, 1] },
}

/** Hands a shader what `apart` reads. */
export function bindApart(
  gl: WebGL2RenderingContext,
  { at }: Program,
  apart = NONE,
) {
  const { part, front, deep, ends, shut } = apart
  gl.uniform1f(at('apart'), part)
  gl.uniform2fv(at('ends'), ends)
  gl.uniform3f(at('inner'), front, 1 / deep, shut * part)
  for (const name of ['cosy', 'gleam', 'walnut', 'rear'] as const) {
    const now = apart[name].map((n, i) => mix(NONE[name][i], n, part))
    gl.uniform3fv(at(name), now)
  }
}

export const apart = `
uniform float apart; // From 0 at the shelf to 1 for a reader who sees all of it on the wall.
uniform vec3 inner; // Where the front is, one by how deep it is, and how much is lost at the back.
uniform vec2 ends;  // Where its middle is, and how far from there its ends are.
uniform vec3 cosy, gleam, walnut, rear;
centroid in vec4 within;

// Which way the surface faces, and how open it is. From further away a moulding is thinner
// than a dot, and the middle of the dot is beside it. Both would be made up there, and
// along a slanted edge that shows as a row of dark dots.
vec4 faced(){ return apart > 0. ? within : vec4(facing, open); }

// How far inside the bookcase this spot is, from 0 at the front to 1 at its back.
float inside(){ return clamp((inner.x - at.z) * inner.y, 0., 1.); }

// An end that the lamp hardly gets to, or not at all, lies in its own shade. The map of all
// shadows is too coarse for light at such a slant, and would put it on there in steps.
float averted(vec3 n, vec3 way){
  float far = at.x - ends.x, side = sign(far);
  return step(ends.y, abs(far)) * smoothstep(.85, .95, n.x * side) * (1. - smoothstep(.2, .5, way.x * side));
}
`
