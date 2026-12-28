import { mix } from '../easing'
import type { Point } from '../geometry'
import type { Frame, Light } from '../stage'
import type { Program } from '../program'
import { bindApart } from './apart'

/** What kind of evening it is: how the lamp hangs, and the room around it. */
export type Evening = {
  /** Added to the way the lamp usually is, to hang it elsewhere. */
  lean: Point
  /** How far off it hangs, as a part of how wide its pool of light is. */
  away: number
  /** How large it is. Coming closer to a large lamp makes less of a difference. */
  large: number
  /** How much less tall than wide its pool of light is. */
  squat: number
  /** What is left of its light a long way outside the pool. */
  outside: number
  /** The soft light of the room, and what is left of that far from the lamp. */
  room: number
  dusk: number
  /** How much less warm than the lamp that is. 1 is no colour at all. */
  pale: number
  /** How much less warm the lamp itself is than in the evening, by day. */
  cool: number
}
/** A plain one, for the others to start from. */
export const EVENING: Evening = {
  lean: [0, 0, 0],
  away: 2,
  large: 0,
  squat: 0,
  outside: 0.13,
  room: 0.3,
  dusk: 1,
  pale: 0,
  cool: 0,
}

/**
 * A cover that swings up passes right by the lamp, where its edge would burn
 * out to white. So past this much light things take less and less more, and the
 * second is the most they ever do.
 */
const CLOSE_UP = [1.3, 0.5]

const unit = (way: Point) => {
  const length = Math.hypot(...way)
  return way.map((n) => n / length) as Point
}
/** High on the left, and in front. */
const usual = unit([-0.5, 0.62, 0.86])

/** Which way the lamp is from the middle of its light. */
export const lampWay = ({ lean }: Evening) =>
  unit(usual.map((n, i) => n + lean[i]) as Point)

/** The lamp as the shaders read it, hung so that its light lands on the pool. */
export function hang({ pool, depth, evening }: Light) {
  const lamp = lampWay(evening)
  const [x, y, wide] = pool
  const { away, large, squat, outside, room, dusk, pale, cool } = evening
  const far = wide * away
  return {
    lamp,
    hung: [x + lamp[0] * far, y + lamp[1] * far, lamp[2] * far - depth],
    form: [1 + squat, far * far * (1 + large), far * far * large],
    evening: [outside, room, dusk, pale],
    cool,
  }
}

/** The light on the way from one to another. */
export function between(from: Light, to: Light, t: number): Light {
  const over = (a: number, b: number) => mix(a, b, t)
  const { evening: was, pool } = from
  const { evening: is } = to
  const names = Object.keys(was).filter((name) => name !== 'lean')
  const evening = names.map((name) => {
    const key = name as Exclude<keyof Evening, 'lean'>
    return [key, over(was[key], is[key])]
  })
  return {
    pool: pool.map((n, i) => over(n, to.pool[i])) as Point,
    depth: over(from.depth, to.depth),
    evening: {
      ...(Object.fromEntries(evening) as Omit<Evening, 'lean'>),
      lean: was.lean.map((n, i) => over(n, is.lean[i])) as Point,
    },
    settle: over(from.settle, to.settle),
    dim: over(from.dim, to.dim),
    apart: to.apart && { ...to.apart, part: to.apart.part * t },
  }
}

/** Hands a shader what `lamp` reads. */
export function bindLamp(
  gl: WebGL2RenderingContext,
  program: Program,
  { view, lamp, hung, form, evening, cool }: Frame,
) {
  const { at } = program
  gl.uniform3fv(at('lamp'), lamp)
  gl.uniform3fv(at('hung'), hung)
  gl.uniform3fv(at('form'), form)
  gl.uniform4fv(at('evening'), evening)
  gl.uniform1f(at('cool'), cool)
  gl.uniform3fv(at('pool'), view.pool)
  gl.uniform1f(at('settle'), view.settle)
  bindApart(gl, program, view.apart)
}

/**
 * The lamp: which way it is from any spot, and how much of its light gets
 * there. Everything that is lit or shines asks here, so it all agrees. Only the
 * shadow map keeps to the one direction in `lamp`.
 *
 * Needs the uniforms `lamp`, `pool` and `settle`.
 */
export const lamp = `
uniform vec3 hung;    // Where it hangs.
uniform vec3 form;    // How much taller its pool counts, then how its light falls off.
uniform vec4 evening; // What is left outside, the room's light, that far off, how pale.

// How near the light is to the finished page's, which comes from one direction
// and is even all over. The page needs that early, to be easy to read.
float evened(){ return 1. - (1. - settle) * (1. - settle); }

vec3 toward(vec3 p){ return normalize(mix(normalize(hung - p), lamp, evened())); }

// About 1 in the middle of its pool of light, more towards the lamp, and hardly
// any far outside.
float pooling(vec3 p){
  vec3 to = hung - p;
  vec2 away = (p.xy - pool.xy) / pool.z * vec2(1, form.x);
  float near = form.y / (dot(to, to) + form.z), over = max(near - ${CLOSE_UP[0].toFixed(2)}, 0.);
  near += over / (1. + over / ${CLOSE_UP[1].toFixed(2)}) - over;
  return mix(near * mix(evening.x, 1., exp(-dot(away, away))), 1., evened());
}
`

/** The colour of the lamp, and the soft light of the room it hangs in. */
export const room = `
uniform float cool;              // How much less warm the lamp is by day.
const float SWEEP_WIDE = 24.;    // The sheen on a cover. Higher is narrower.
const float SWEEP_LEATHER = .07; // How strong it is on the leather
const float SWEEP_FOIL = .8;     // and on the gold.
const float SWEEP_PALE = .3;     // 0 keeps the leather's own colour, 1 is white.
const float PAPER_FULL = .6;     // How much of the lamp paper takes in full,
const float PAPER_OVER = .25;    // and the most it ever gets on top of that.

// A cover is flat and rubbed smooth, so it shows the lamp and its shade as one
// wide sheen, which travels as the book turns. The grain has no part in it, or
// it would sparkle.
bool isCover(){ return kind == LEATHER && !isSpine(); }
float sweeping(float facing, float toLamp){
  return exp((facing - 1.) * SWEEP_WIDE) * smoothstep(0., .25, toLamp);
}

// What a cover does to the colour of whatever shines on it. Dark ones shine
// less, or their titles would be harder to read just as the sheen crosses them.
vec3 polished(vec3 leather){
  float most = max(max(leather.r, leather.g), max(leather.b, .001));
  return mix(leather / most, vec3(1), SWEEP_PALE) * min(sqrt(most) * 2.6, 1.);
}

// Paper that is lit until it reaches white turns yellow on the way, so close to
// the lamp it gets a little less.
float onPaper(float falloff){
  float far = 1. - evened(), over = falloff - mix(PAPER_FULL, 1., evened());
  if (over <= 0. || far <= 0.) return falloff;
  return falloff - over + PAPER_OVER * far * (1. - exp(-over / (PAPER_OVER * far)));
}

// The lamp is brighter than the finished page's light, and that goes first. Its
// warmth is the last thing to leave, slowly, as the page comes closer.
float cooled(){ return 1. - sqrt(max(1. - settle, 0.)); }

vec3 lampColour(){
  vec3 warm = mix(vec3(1., .8167, .5833), vec3(1., .98, .96), cool);
  return mix(warm, vec3(1), cooled()) * mix(1.2, 1., evened());
}

// The soft light of the room. Paper stays cream in it, or it would look grey.
vec3 sky(float falloff){
  vec3 soft = mix(vec3(1., .8163, .6735), vec3(.84), isPage() ? 0. : evening.w);
  float level = .98 * evening.y * mix(evening.z, 1., min(falloff, 1.));
  return mix(soft, vec3(1), cooled()) * mix(level, .28, evened());
}
`
