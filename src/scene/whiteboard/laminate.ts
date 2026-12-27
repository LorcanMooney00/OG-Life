import type { Program } from '../program'
import type { Plan } from '../room/plan'

/** How far off the wall is that the board shows, on the other side of the room, for a `k`
 * of 1. As that is so far away, it goes past at another pace than the board does. */
export const ACROSS = 3300

type Pair = [number, number]
/** A window in that wall: where its glass begins and ends, across from the middle of the
 * board and up from the upper edge of its frame, for a `k` of 1. And where the bars are,
 * the upright one first. */
type Window = { from: Pair; to: Pair; bars: [number, number, number] }

/** One down to the floor on the right, and one over a sill on the left. They are not alike,
 * or one would take them for a pattern. A phone always has a part of one of them on it. */
const DOOR: Window = {
  ...{ from: [-60, -1450], to: [880, 330] },
  bars: [410, -300, -900],
}
const WINDOW: Window = {
  ...{ from: [-1560, -800], to: [-740, 330] },
  bars: [-1150, 10, 10],
}
/** Where the two lamps are, high up. */
const LAMPS: Pair[] = [
  [330, 420],
  [-1500, 380],
]

/**
 * How much light each of these adds to the board, right before it. It throws back hardly
 * any of it, but the sky is far lighter than anything in here. All of it stays dark or
 * light enough for everything that is written there, see the test.
 */
export type Shine = Record<
  /** The wall down at the floor and up at the ceiling, the frame of a window, its glass,
   * what spreads from that, and the same for a lamp. */
  'low' | 'high' | 'frame' | 'glass' | 'around' | 'lamp' | 'glow',
  number[]
>
export const DAY: Shine = {
  ...{ low: [0.004, 0.003, 0.002], high: [0.016, 0.016, 0.015] },
  ...{ frame: [0.018, 0.018, 0.018], glass: [0.136, 0.133, 0.128] },
  ...{ around: [0.034, 0.034, 0.034], lamp: [0, 0, 0], glow: [0, 0, 0] },
}
/** It is getting dark outside, so the glass is blue. */
export const EVENING: Shine = {
  ...{ low: [0.0002, 0.0002, 0.0002], high: [0.002, 0.0016, 0.0011] },
  ...{ frame: [0.001, 0.0008, 0.0006], glass: [0.0026, 0.0044, 0.0076] },
  ...{ around: [0, 0, 0] },
  ...{ lamp: [0.015, 0.0116, 0.0078], glow: [0.0092, 0.0066, 0.004] },
}

export function bindLaminate(
  gl: WebGL2RenderingContext,
  { at }: Program,
  { isDark, k }: Plan,
) {
  const { low, high, frame, glass, around, lamp, glow } = isDark ? EVENING : DAY
  gl.uniform1f(at('large'), k)
  gl.uniform3fv(
    at('shine'),
    [low, high, frame, glass, around, lamp, glow].flat(),
  )
}

const glsl = (all: number[]) =>
  `vec${all.length}(${all.map((n) => n.toFixed(1)).join(', ')})`
const paneOf = ({ from, to, bars }: Window) =>
  `${glsl([...from, ...to])}, ${glsl(bars)}`

/**
 * The room that a smooth clear coat over white shows, a little dull. It has no picture of
 * that: windows are only boxes with soft edges. All of the numbers are for a \`k\` of 1.
 */
export const laminate = `
uniform float large;    // How large all furniture is.
uniform vec3 shine[7];  // In the order of \`Shine\`.
const float ACROSS = ${ACROSS.toFixed(1)};

// How much of a box is there, with edges so soft.
float inBox(vec2 p, vec4 box, float soft_){
  vec4 in_ = smoothstep(-soft_, soft_, vec4(p - box.xy, box.zw - p));
  return in_.x * in_.y * in_.z * in_.w;
}
// The light of a window: its glass between the bars, the frame around that, and what spreads.
vec3 window_(vec2 p, vec4 box, vec3 bars){
  vec3 off = (p.xyy - bars) / vec3(56, 42, 42), left = max(1. - off * off, 0.);
  left = 1. - vec3(.92, .62, .62) * left * left;
  // There is sky above, and what stands outside below.
  float glass = inBox(p, box, 34.) * left.x * left.y * left.z * mix(.8, 1.05, smoothstep(-900., 100., p.y));
  return shine[3] * glass + shine[2] * inBox(p, box + vec4(-48, -48, 48, 48), 26.) + shine[4] * inBox(p, box, 640.);
}
vec3 lamp_(vec2 p, vec2 to){
  vec2 off = p - to;
  float far = dot(off, off);
  return shine[5] * exp(far / -72000.) + shine[6] * exp(far / -630000.);
}
// What there is on the other side of the room, so far from the middle of the board and
// from its upper edge.
vec3 mirrored(vec2 p){
  p /= large;
  vec3 c = mix(shine[0], shine[1], smoothstep(-1500., 700., p.y))
    + window_(p, ${paneOf(DOOR)}) + window_(p, ${paneOf(WINDOW)});
  if (shine[5].r > 0.) c += ${LAMPS.map((lamp) => `lamp_(p, ${glsl(lamp)})`).join(' + ')};
  return c;
}
`
