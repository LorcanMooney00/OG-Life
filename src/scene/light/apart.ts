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
  ...{ part: 0, front: 0, deep: 1, shut: 0, cosy: [0, 0, 0] },
  ...{ gleam: [0, 0, 0], walnut: [1, 1, 1], rear: [1, 1, 1] },
}

/** Hands a shader what `apart` reads. */
export function bindApart(
  gl: WebGL2RenderingContext,
  { at }: Program,
  apart = NONE,
) {
  const { part, front, deep, shut } = apart
  gl.uniform1f(at('apart'), part)
  gl.uniform3f(at('inner'), front, 1 / deep, shut * part)
  for (const name of ['cosy', 'gleam', 'walnut', 'rear'] as const) {
    const now = apart[name].map((n, i) => mix(NONE[name][i], n, part))
    gl.uniform3fv(at(name), now)
  }
}

export const apart = `
uniform vec3 inner; // Where the front is, one by how deep it is, and how much is lost at the back.
uniform vec3 cosy, gleam, walnut, rear;

// How far inside the bookcase this spot is, from 0 at the front to 1 at its back.
float inside(){ return clamp((inner.x - at.z) * inner.y, 0., 1.); }
`
