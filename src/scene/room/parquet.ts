/**
 * How the blocks of the parquet are laid: a herringbone that points into the corner of the
 * room. Every block lies along one of the two walls, and the arrows that they make run from
 * the reader to the corner, so both walls have the same floor before them. All sizes are for
 * a `k` of 1, as in `Plan`.
 */

/** How wide a block is, and how many times as long. */
export const BLOCK = 84
export const TIMES = 5

/** Which block a spot is on, in blocks' widths from the corner of the room: the square where
 * it begins, and whether it lies along x. `herringbone` in the shader is the same. */
export function blockAt(x: number, z: number) {
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const round = 2 * TIMES
  const step = (((i - j) % round) + round) % round
  return step < TIMES
    ? { from: [i - step, j], lies: true }
    : { from: [i, j - (round - 1 - step)], lies: false }
}

export const parquet = `
// The block at a spot, in blocks' widths from the corner of the room: the square where it
// begins, and 1 if it lies along x. One square further along both walls, all is the same again.
vec3 herringbone(vec2 q){
  vec2 square = floor(q);
  float step_ = floor(mod(square.x - square.y + .5, ${2 * TIMES}.));
  return step_ < ${TIMES}. ? vec3(square.x - step_, square.y, 1) : vec3(square.x, square.y - ${2 * TIMES - 1}. + step_, 0);
}
// Four numbers from 0 to 1 that go with a block, without a pattern.
vec4 chance(vec2 from){
  vec4 a = fract(from.xyxy * vec4(.1031, .103, .0973, .1099));
  a += dot(a, a.wzxy + 33.33);
  return fract((a.xxyz + a.yzzw) * a.zywx);
}
`
