import { isChristmas } from '../../lib/season'
import type { Program } from '../program'
import { flat, type Side } from './fold'
import type { Plan } from './plan'

// What only the floor has of the light: how that gathers in some places and leaves others in the
// dark, the shades that seat the room on it, the sun and the candles, and how much its varnish
// mirrors. All of the rest of the room is lit without it.

/** All sizes are for a `k` of 1, and on the floor: from the wall with the books, and from the one
 * with the board. */
type Mood = {
  /** Where there is most of the light, and how far from there it goes. */
  middle: number[]
  goes: number
  /** What there is of the lamp there, and of the soft light. */
  peak: number[]
  /** The same far from there. */
  least: number[]
  /** The colour of the light, which has been on dark walls before. */
  tint: number[]
  /** What gets everywhere. Without it the deepest shades would be black. */
  stray: number[]
  /** How dark it is right at the skirting, a hand from there, and a step from there. */
  seat: number[]
  /** The same under the bookcase and under the board. */
  under: number[]
  /** What the sun gives where its panes lie. */
  sun: number[]
  /** What the candles and the fairy lights give the floor before the bookcase, and their image
   * in the varnish. Outside of Christmas there are only the candles, see `ALONE`. */
  candles: number[]
  image: number[]
  /** How much the varnish mirrors from right above, how much more from as low as can be, and how
   * much at the most. */
  gloss: number[]
  /** How much stronger than it is one sees the panelling in it, the wall over that, and the board.
   * As they are, they would hardly be told from the wood. */
  polish: number[]
  /** The pool of the lamp, on top of what it gives the walls. */
  extra: number
}

const MOODS: Record<'light' | 'dark', Mood> = {
  light: {
    ...{ middle: [1050, 1000], goes: 1800, extra: 0 },
    ...{ peak: [0.84, 0.76], least: [0.22, 0.38] },
    ...{ tint: [1.06, 0.97, 0.88], stray: [0.05, 0.035, 0.025] },
    ...{ seat: [0.6, 0.42, 0.46], under: [0.3, 0.2] },
    ...{ sun: [0.72, 0.58, 0.4], candles: [0, 0, 0], image: [0, 0, 0] },
    ...{ gloss: [0.12, 1.3, 0.5], polish: [2.4, 2.2, 0.38] },
  },
  dark: {
    ...{ middle: [1000, 950], goes: 900, extra: 0.46 },
    ...{ peak: [0.8, 0.95], least: [0.08, 0.34] },
    ...{ tint: [1.02, 0.98, 0.88], stray: [0.08, 0.05, 0.032] },
    ...{ seat: [0.6, 0.42, 0.5], under: [0.1, 0.25] },
    ...{ sun: [0, 0, 0], candles: [1.2, 0.6, 0.2] },
    ...{ image: [0.6, 0.25, 0.07] },
    ...{ gloss: [0.12, 1.3, 0.5], polish: [2.8, 2.8, 1] },
  },
}

/** How far the light of the candles goes on the floor, and how much there is of it without the
 * fairy lights. */
const CANDLES = 620
const ALONE = 0.5
/** The panes of the sun on the floor: how far from the wall with the books the first ones begin,
 * how long the low sun draws each of them, and how wide the bar in between is. */
const PANES = [560, 640, 74]

/** Hands the shader of the floor what `floorLight` needs. */
export function bindFloorLight(
  gl: WebGL2RenderingContext,
  at: Program['at'],
  plan: Plan,
  side: Side,
) {
  const { bookcase, corner, wall, k } = plan
  const mood = MOODS[plan.isDark ? 'dark' : 'light']
  const { middle, goes, peak, least } = mood
  gl.uniform3f(
    at('pool'),
    ...([
      corner + middle[0] * k,
      wall + middle[1] * k,
      1 / (goes * k),
    ] as const),
  )
  gl.uniform4f(at('gathered'), peak[0], peak[1], least[0], least[1])
  for (const name of ['tint', 'stray', 'seat', 'gloss', 'polish'] as const)
    gl.uniform3fv(at(name), mood[name])
  gl.uniform1f(at('extra'), mood.extra)
  gl.uniform2fv(at('under_'), mood.under)
  gl.uniform3fv(at('sunHere'), mood.sun)
  const lights = isChristmas(new Date()) ? 1 : ALONE
  const [here, there] = [mood.candles, mood.image].map((tone) =>
    tone.map((n) => n * lights),
  )
  gl.uniform3fv(at('candleTone'), here)
  gl.uniform3fv(at('image'), there)
  gl.uniform3fv(at('panes'), PANES)
  // Where the lights on the bookcase are, in the measure of this wall.
  const { left, right, front } = bookcase
  const [near, , from] = flat(plan, side, [right, 0, front])
  gl.uniform4f(
    at('candles'),
    ...([near, from, from + right - left, 1 / (CANDLES * k)] as const),
  )
}

export const floorLight = `
uniform vec3 pool;      // The middle of the light, and one by how far it goes.
uniform vec4 gathered;  // What there is there of the lamp and of the soft light, and far from there.
uniform vec3 tint, stray, seat, gloss, sunHere, candleTone; // As in \`MOODS\`.
uniform vec2 under_;
uniform float extra;
uniform vec4 candles;   // Where the lights on the bookcase are, from where to where, and one by
                        // how far they reach.
uniform vec3 panes;

// How much is hidden so far off something that reaches so far: 1 right at it.
vec2 hides(vec2 far, float reach){ return 1. - far * inversesqrt(far * far + reach * reach); }

// What the two walls leave of the light, and what hangs on them. \`from\` is how far off each
// skirting is, for a \`k\` of 1.
float seated(vec3 p, vec2 from){
  vec2 left = (1. - seat.x * hides(from, 9.)) * (1. - seat.y * hides(from, 75.)) * (1. - seat.z * hides(from, 480.));
  // The board and the bookcase have a wide soft shade under them, which goes out to the sides.
  vec4 in_ = eased(vec4(p.x - boxFrom[1].x, boxTo[1].x - p.x, p.z - candles.y, candles.z - p.z) / (300. * laid.y));
  left *= 1. - under_.yx * in_.xz * in_.yw * hides(from, 340.);
  return left.x * left.y;
}
// The sun through the window, which lies on the walls as well. Here it is drawn out long, as
// it is so low, and its edges with it.
float sunPanes(vec3 p, float out_){
  if (sunTone.r <= 0.) return 0.;
  vec2 pane = vec2(PANE.x, panes.y), next = vec2(NEXT.x, panes.y + panes.z);
  vec2 at_ = vec2(dot(sunAcross, vec4(p, 1)), out_ - panes.x), soft_ = vec2(34, 60);
  vec2 in_ = clamp(floor((at_ + .5 * (next - pane)) / next), vec2(0), vec2(MANY.x - 1., 1));
  if (in_.x == 2.) return 0.;
  at_ -= in_ * next;
  vec2 part = smoothstep(-soft_, soft_, at_) * (1. - smoothstep(pane - soft_, pane + soft_, at_));
  return part.x * part.y;
}
// All of the light on a spot of the floor.
vec3 onFloor(vec3 p, vec2 from, float left){
  vec2 to = (p.xz - pool.xy) * pool.z, off = vec2(p.x - candles.x, p.z - clamp(p.z, candles.y, candles.z)) * candles.w;
  float most = exp(-dot(to, to));
  vec2 there = mix(gathered.zw, gathered.xy, most);
  float by = 1. / (1. + dot(off, off));
  vec3 up = vec3(0, 1, 0), light = (lamplit(p, up) * there.x + lampTone * (extra * most) + soft(p, up) * there.y) * tint;
  light += sunHere * sunPanes(p, from.y) + candleTone * (by * by);
  // Where there is less, more of it has been on wood before, and is redder.
  return light * left * mix(vec3(1, .84, .73), vec3(1), left) + stray;
}
// How much the varnish mirrors: \`up\` is 1 from right above it, and 0 from as low as can be.
float glancing(float up, float dull){
  float low = 1. - up;
  return min((gloss.x + gloss.y * low * low * low) * (1. - .8 * dull), gloss.z);
}
`
