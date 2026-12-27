import type { Program } from '../program'
import type { Side } from './fold'
import { lookIn } from './looks'
import type { Plan } from './plan'

/** Which way the sun is: lower than the lamp, and more from the side. */
const SUN = [-0.78, 0.52, 0.72]
/** The window as its light lies on the wall: how wide and high a pane is, two beside
 * each other and two rows of them, how wide the bars are, how soft all of it, and how
 * far it falls on the way across. */
export const PANE = [611, 534]
export const BAR = 86
const SOFT = 95
export const FALLS = 0.36
/** How far inside the right end of the board it ends, and how far over that. */
const IN = 57
const OVER = 67
/** The board for which it is that large. */
const WIDE = 1765

/** Hands a shader where the sun comes in. In the evening it does not, and it only falls on the
 * wall with the board. */
export function bindDaylight(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
  side: Side,
) {
  const { board, wall, k } = plan
  const long = Math.hypot(...SUN)
  const [x, y, z] = SUN.map((n) => n / long)
  // Larger over a larger board, or it would look lost there.
  const size = Math.max(k, (board.right - board.left) / WIDE)
  const wide = (2 * PANE[0] + BAR) * size
  const left = board.right - IN * k - wide
  gl.uniform4f(at('sunWay'), x, y, z, wall)
  gl.uniform3f(at('sunAt'), left, board.top + OVER * k + FALLS * wide, 1 / size)
  gl.uniform3fv(at('sunTone'), side === 'board' ? lookIn(plan).sun : [0, 0, 0])
}

const glsl = (n: number) => n.toFixed(4)
const [wide, high] = PANE.map(glsl)

/**
 * The sun, which comes through a window on the left. On the wall between the two and
 * over the board one sees its panes, as soft as light is from so far. None of it lies on
 * what is written.
 */
export const daylight = `
uniform vec4 sunWay;  // Which way it is, and where the wall is.
uniform vec3 sunAt;   // Its lower left corner on the wall, and one by how large it is.
uniform vec3 sunTone;

const float SOFT = ${glsl(SOFT)};
const vec2 PANE = vec2(${wide}, ${high}), NEXT = PANE + ${glsl(BAR)}, WINDOW = PANE + NEXT;
// Two panes with a bar between them, across and up.
vec2 panes(vec2 v){
  return smoothstep(-SOFT, SOFT, v) - smoothstep(PANE - SOFT, PANE + SOFT, v)
    + smoothstep(NEXT - SOFT, NEXT + SOFT, v) - smoothstep(WINDOW - SOFT, WINDOW + SOFT, v);
}
vec3 sunny(vec3 p, vec3 n){
  if (sunTone.r <= 0.) return vec3(0);
  vec2 at_ = p.xy - sunWay.xy / sunWay.z * (p.z - sunWay.w) - sunAt.xy;
  at_.y += ${glsl(FALLS)} * at_.x;
  at_ *= sunAt.z;
  // Most of the wall is out of its way.
  if (any(greaterThan(abs(at_ - .5 * WINDOW), .5 * WINDOW + SOFT))) return vec3(0);
  vec2 part = panes(at_);
  return sunTone * (part.x * part.y * max(dot(n, sunWay.xyz), 0.) / sunWay.z);
}
`
