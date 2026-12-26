import type { Program } from '../program'
import type { Plan } from './plan'

/** Which way the sun is: lower than the lamp, and more from the side. */
const SUN = [-0.78, 0.5, 0.72]
/** From the bookcase to where its light begins, just past the shadow of that. */
const PAST = 400
/** The window as its light lies on the wall: how wide and how high it is, how far it
 * falls on the way across, how wide its bars are, and how soft at first and in the end. */
const WIDE = 1570
const HIGH = 1840
const FALLS = 0.32
const BAR = 58
const SOFT = [95, 210]
/** So far over the board it is gone, as nothing lies on what is written there. */
const OVER = [-10, 420]
const LIGHT = [0.27, 0.235, 0.165]

/** Hands a shader where the sun comes in. In the evening it does not. */
export function bindDaylight(
  gl: WebGL2RenderingContext,
  { at }: Program,
  { bookcase, board, wall, k, isDark }: Plan,
) {
  const [x, y, z] = SUN
  const long = Math.hypot(x, y, z)
  const left = bookcase.right + PAST * k
  gl.uniform4f(at('sunWay'), x / long, y / long, z / long, wall)
  gl.uniform4f(
    at('sunAt'),
    left + (WIDE / 2) * k,
    board.top + (HIGH / 2 - (FALLS * WIDE) / 2) * k,
    2 / (WIDE * k),
    2 / (HIGH * k),
  )
  gl.uniform2f(at('sunOver'), board.top + OVER[0] * k, board.top + OVER[1] * k)
  gl.uniform3fv(at('sunTone'), isDark ? [0, 0, 0] : LIGHT)
}

const glsl = (n: number) => n.toFixed(4)

/**
 * The sun, which comes through a window on the left. On the wall one sees its panes, two
 * beside each other and three rows of them. They are as soft as light is from so far, so
 * that hardly anything is left of the bars between them.
 */
export const daylight = `
uniform vec4 sunWay;  // Which way it is, and where the wall is.
uniform vec4 sunAt;   // The middle of its light on the wall, and one by half its size.
uniform vec2 sunOver; // From where to where it comes up over the board.
uniform vec3 sunTone;

vec3 sunny(vec3 p, vec3 n){
  if (sunTone.r <= 0.) return vec3(0);
  vec2 spot = p.xy - sunWay.xy / sunWay.z * (p.z - sunWay.w), to = spot - sunAt.xy;
  to.y += ${glsl(FALLS)} * to.x;
  to *= sunAt.zw;
  // Softer the further it has come.
  float far = clamp(.5 + .3 * to.x + .2 * to.y, 0., 1.);
  vec2 soft = mix(${glsl(SOFT[0])}, ${glsl(SOFT[1])}, far) * vec2(${glsl(2 / WIDE)}, ${glsl(2 / HIGH)});
  const vec2 bar = ${glsl(BAR / 2)} * vec2(${glsl(2 / WIDE)}, ${glsl(2 / HIGH)});
  vec2 off = abs(to);
  vec4 across = eased(vec4(to.x + bar.x, to.x - bar.x, off.x - 1., 0) / soft.x);
  vec4 down = eased(vec4(off.y - .3333 + bar.y, off.y - .3333 - bar.y, off.y - 1., 0) / soft.y);
  float panes = (1. - across.x + across.y - across.z) * (1. - down.x + down.y - down.z);
  return sunTone * (max(panes, 0.) * smoothstep(sunOver.x, sunOver.y, spot.y) * max(dot(n, sunWay.xyz), 0.) / sunWay.z);
}
`
