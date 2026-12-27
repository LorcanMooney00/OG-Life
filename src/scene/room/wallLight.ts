import type { Program } from '../program'
import type { Side } from './fold'
import type { Plan } from './plan'
import { poolFor } from './pool'
import { CORNICE } from './wainscot'

// What only the wall over the rail has of the light: how that gathers in some places and leaves
// others in the dark, and the shades right around what is on the wall. All of the rest of the
// room is lit without it.

/** All sizes are for a `k` of 1. */
type Mood = {
  /** Where there is most of the light, from the corner and over the floor, and how far from
   * there it goes, across and up. */
  middle: number[]
  goes: number[]
  /** What there is of the lamp far from there, and of the soft light. */
  least: number[]
  /** What there is of the lamp in the middle. */
  peak: number
  /** The colour of the soft light, which has been on burgundy paint and on walnut before. */
  tint: number[]
  /** What goes back and forth between the walls and gets everywhere. Without it the deepest
   * shades would be black. */
  stray: number[]
  /** How much of the soft light is gone where the lamp is out of sight. */
  shut: number
  /** What the candles on the shelves give the wall beside them, all year. */
  candles: number[]
}

const MOODS: Record<'light' | 'dark', Mood> = {
  // The window is behind whoever stands before the board. So there is more light on the
  // wall with that, and less and less along the one with the books.
  light: {
    ...{ middle: [900, 1250], goes: [2300, 1150], least: [0.3, 0.5] },
    ...{ peak: 1.04, tint: [1.04, 0.94, 0.88], stray: [0.09, 0.055, 0.05] },
    ...{ shut: 0.3, candles: [0, 0, 0] },
  },
  dark: {
    ...{ middle: [1250, 1300], goes: [1500, 850], least: [0.08, 0.28] },
    ...{ peak: 1.16, tint: [1.12, 0.92, 0.72], stray: [0.17, 0.1, 0.06] },
    ...{ shut: 0.3, candles: [0.5, 0.21, 0.06] },
  },
}

/** How far down the ledge under the board hangs. */
const LEDGE = 17
/** So far off that it gives no shade. */
const NOWHERE = [-1e5, -1e5, -1e5, -1e5]

/** Hands the shader of the wall what `wallLight` needs. */
export function bindWallLight(
  gl: WebGL2RenderingContext,
  at: Program['at'],
  plan: Plan,
  side: Side,
) {
  const { board, bookcase, corner, floor, wall, rail, ceiling, k } = plan
  const { isDark } = plan
  const mood = MOODS[isDark ? 'dark' : 'light']
  const { middle, goes, least, shut } = mood
  const wide = poolFor(board.right - corner, k)
  // In the evening each wall has a pool of its own, and those meet in the corner. By day there
  // is one for both.
  const out = isDark && side === 'books' ? -1 : 1
  gl.uniform2f(
    at('most'),
    corner + out * middle[0] * wide,
    floor + middle[1] * k,
  )
  gl.uniform2f(at('fades'), 1 / (goes[0] * wide), 1 / (goes[1] * k))
  gl.uniform3f(at('least'), least[0], least[1], shut)
  gl.uniform1f(at('peak'), mood.peak)
  for (const name of ['tint', 'stray', 'candles'] as const)
    gl.uniform3fv(at(name), mood[name])
  // The ledge under the board belongs to it.
  const thing =
    side === 'books' ? bookcase : { ...board, foot: board.foot - LEDGE }
  // The pictures in test/room/still are of the bare wall as well, and have the board behind it.
  const { left, foot, right, top } = thing
  const hangs = thing.front > wall ? [left, foot, right, top] : NOWHERE
  gl.uniform4fv(at('hangs'), hangs)
  // The board is so thin that one would hardly see its shade above it.
  const deep = Math.max(thing.front - wall, 75 * k)
  gl.uniform4f(at('trim'), rail, ceiling + CORNICE[0][0] * k, 1 / k, deep)
}

/** For the corners of the net. */
export const gathered = `
uniform vec2 most, fades; // Where there is most of the light, and one by how far it goes.
uniform vec3 least;       // What is left far from there, of the lamp and of the soft light, and
                          // how much of that goes with the lamp.
uniform float peak;       // How much there is of the lamp in the middle.
// How much there is of the lamp and of the soft light, from there on down.
vec2 gathers(vec3 p){
  vec2 off = (p.xy - most) * fades;
  return mix(least.xy, vec2(peak, 1), exp(-dot(off, off)));
}`

/** For every dot. */
export const hugged = `
uniform vec3 least, tint, stray, candles; // As in \`MOODS\`.
uniform vec4 hangs; // What hangs on this wall: its left, its foot, its right and its top.
uniform vec4 trim;  // The top of the rail, the foot of the cornice, one by \`k\`, and how far
                    // out from the wall the thing on it stands.

// How much is hidden so far off something, for two that reach so far: 1 right at it.
vec2 hides(vec2 far, vec2 reach){ return 1. - far * inversesqrt(far * far + reach * reach); }

// What the bookcase or the board, the cornice and the rail leave of the light on the wall right
// beside them. Where there is less, more of it has been on the wall before, and is redder.
vec3 hugging(vec3 p){
  vec2 out_ = max(max(hangs.xy - p.xy, p.xy - hangs.zw), 0.);
  float far = length(out_), least_ = fine * away(p);
  // Most of the light is from above, so there is more shade below.
  float below = max(hangs.y - p.y, 0.) / (far + 1.);
  vec2 thing = hides(vec2(far), vec2(7. / trim.z + least_, trim.w * (.7 + .2 * below)));
  // What hangs on the other wall has none here, so in the corner this has to be gone.
  thing *= smoothstep(0., 250., abs(p.x - meets.x) * trim.z);
  float left = (1. - .4 * thing.x) * (1. - (.36 + .06 * below) * thing.y);
  // The cornice has a fine dark line under it, and a wide soft shade.
  vec2 cornice = hides(vec2(max(trim.y - p.y, 0.)), vec2(5. / trim.z + least_, 110. / trim.z));
  left *= (1. - .42 * cornice.x) * (1. - .5 * cornice.y);
  float rail = hides(vec2(max(p.y - trim.x, 0.)), vec2(3. / trim.z + least_)).x;
  left *= 1. - .5 * rail;
  return left * mix(vec3(1, .8, .76), vec3(1), left);
}
// The rail is lit from above and throws some of that back, in the colour of walnut.
vec3 railBack(vec3 p){
  float up = max(p.y - trim.x, 0.) * trim.z / 36.;
  return vec3(.55, .28, .15) / (1. + up * up);
}

// The sun through the window, as \`sunny\` has it, but with edges as clear as on something
// close by.
vec3 panes(vec3 p, vec3 n){
  if (sunTone.r <= 0.) return vec3(0);
  const float soft_ = 24.;
  vec2 at_ = vec2(dot(sunAcross, vec4(p, 1)), dot(sunUp, vec4(p, 1)));
  if (any(greaterThan(abs(at_ - .5 * WINDOW), .5 * WINDOW + soft_))) return vec3(0);
  vec2 in_ = clamp(floor((at_ + .5 * (NEXT - PANE)) / NEXT), vec2(0), MANY - 1.);
  // One of the columns is the wall between two windows, \`BETWEEN\` there.
  if (in_.x == 2.) return vec3(0);
  at_ -= in_ * NEXT;
  vec2 part = smoothstep(-soft_, soft_, at_) * (1. - smoothstep(PANE - soft_, PANE + soft_, at_));
  return sunTone * (part.x * part.y * max(dot(n, sunWay), 0.) / sunWay.z);
}`
