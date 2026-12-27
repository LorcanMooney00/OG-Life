import type { Program } from '../program'
import { tone } from '../room/paint'
import type { Plan } from '../room/plan'
import { ACROSS } from './opposite'

/** Its own white by day, and the black that it is in the evening. Both are darker than they
 * look, as what the laminate shows comes on top. And how light its edge is. */
export const ENAMEL = tone('#e5e6e8', '#0f1113')
const EDGING = tone('#6f6e6c', '#2a2927')

/** How far to the left and to the right of its ends there is a wall as well, for a `k` of 1.
 * The one on the left is that of the bookcase. */
const ASIDE = [330, 5000]

type Pair = [number, number]
/** A window in that wall: where its glass begins and ends, across from the middle of the
 * board and up from the upper edge of its frame, for a `k` of 1. And where the bars are,
 * the upright one first. */
type Window = { from: Pair; to: Pair; bars: [number, number, number] }

/** One down to the floor on the right, and a narrow one over a sill on the left. They are
 * not alike, or one would take them for a pattern. A phone always has a part of one of
 * them on it. */
const DOOR: Window = {
  ...{ from: [-60, -1450], to: [880, 330] },
  bars: [410, -300, -900],
}
const WINDOW: Window = {
  ...{ from: [-960, -800], to: [-470, 330] },
  bars: [-715, 10, 10],
}
/** Where the two lamps are, high up. */
const LAMPS: Pair[] = [
  [330, 420],
  [-900, 380],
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
  ...{ frame: [0.018, 0.018, 0.018], glass: [0.14, 0.137, 0.132] },
  ...{ around: [0.048, 0.047, 0.045], lamp: [0, 0, 0], glow: [0, 0, 0] },
}
/** It is getting dark outside, so the glass is blue. */
export const EVENING: Shine = {
  ...{ low: [0.0002, 0.0002, 0.0002], high: [0.002, 0.0016, 0.0011] },
  ...{ frame: [0.001, 0.0008, 0.0006], glass: [0.0026, 0.0044, 0.0076] },
  ...{ around: [0, 0, 0] },
  ...{ lamp: [0.0136, 0.0106, 0.0072], glow: [0.0106, 0.0077, 0.0047] },
}

export function bindLaminate(
  gl: WebGL2RenderingContext,
  { at }: Program,
  { isDark, k }: Plan,
) {
  const { low, high, frame, glass, around, lamp, glow } = isDark ? EVENING : DAY
  gl.uniform3fv(at('colour'), ENAMEL(isDark))
  gl.uniform3fv(at('edging'), EDGING(isDark))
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
 * A smooth clear coat over white, a little dull, and the room that one sees in it. There is
 * no picture of that: windows are only boxes with soft edges. All places are from the middle
 * of the board and from its upper edge, and the numbers here are for a \`k\` of 1.
 */
export const laminate = `
uniform sampler2D enamel;
uniform float large;    // How large all furniture is.
uniform vec3 shine[7];  // In the order of \`Shine\`.
const float METRE = 700.;

// How the laminate is bent a little at that spot of the board, and what wiping has left there.
// Red and blue of the picture are for the one, and green for the other. The same picture,
// turned and larger, has the long waves, and says where anything was wiped off at all.
vec3 uneven(vec2 spot){
  vec3 made = texture(enamel, spot / METRE / vec2(1.6, -.8), .7).rgb;
  vec3 broad = texture(enamel, spot.yx / METRE / vec2(4.7, 2.6)).rgb;
  vec2 bent = vec2(-.009, .009) * (made.br - made.g) + vec2(-.015, .015) * (broad.br - broad.g);
  return vec3(bent, (made.g - .502) * mix(.35, 1.25, smoothstep(.44, .6, broad.g)));
}

// How much of a box is there, with edges so soft.
float inBox(vec2 p, vec4 box, float soft_){
  vec4 in_ = smoothstep(-soft_, soft_, vec4(p - box.xy, box.zw - p));
  return in_.x * in_.y * in_.z * in_.w;
}
// The light of a window: its glass between the bars, the frame around that, and what spreads.
vec3 window_(vec2 p, vec4 box, vec3 bars){
  vec3 off = (p.xyy - bars) / vec3(56, 42, 42), left = max(1. - off * off, 0.);
  left = 1. - vec3(.92, .62, .62) * left * left;
  // There is sky above, and below that what grows outside.
  float grown = 38. * sin(p.x * .0071) + 24. * sin(p.x * .0173 + 1.);
  float sky = mix(.62, .86, smoothstep(-1300., -400., p.y)) + .2 * smoothstep(-70., 70., p.y + 430. - grown);
  float glass = inBox(p, box, 34.) * left.x * left.y * left.z * sky;
  return shine[3] * glass + shine[2] * inBox(p, box + vec4(-48, -48, 48, 48), 26.) + shine[4] * inBox(p, box, 640.);
}
vec3 lamp_(vec2 p, vec2 to){
  vec2 off = p - to;
  // The lamp itself, and its light on the wall. Both end before \`REACH\`.
  vec2 left = max(1. - dot(off, off) / vec2(450. * 450., 1100. * 1100.), 0.);
  left *= left;
  return shine[5] * left.x + shine[6] * left.y;
}
// How light the other side of the room is there.
vec3 opposite(vec2 p){
  vec3 c = mix(shine[0], shine[1], smoothstep(-1500., 700., p.y))
    + window_(p, ${paneOf(DOOR)}) + window_(p, ${paneOf(WINDOW)});
  if (shine[5].r > 0.) c += ${LAMPS.map((lamp) => `lamp_(p, ${glsl(lamp)})`).join(' + ')};
  return c;
}
// What one sees of the room along r from a spot of the board that is so far from its ends.
// That is on the other side of it, or aside of the board where the glance is so low that it
// gets there first.
vec3 mirrored(vec2 spot, vec2 ends, vec3 r){
  vec2 aside = ends + ${glsl(ASIDE)} * large;
  float far = min(${ACROSS.toFixed(1)} * large / max(r.z, 1e-3), (r.x < 0. ? aside.x : aside.y) / max(abs(r.x), 1e-3));
  return opposite((spot + r.xy * far) / large);
}
`
