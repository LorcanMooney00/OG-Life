import type { Program } from '../program'
import type { Plan } from '../room/plan'

/** What shines there: how far to the right and up from straight to the reader, in
 * degrees, how large that is to each side, and how soft its edges are. */
type Shine = {
  at: [number, number]
  half: [number, number]
  soft: number
  tone: number[]
}
type Room = { above: number[]; below: number[]; shines: Shine[] }

/** The window on the left, the one on the right, the ceiling, and the floor. */
const DAY: Room = {
  ...{ above: [0.64, 0.63, 0.61], below: [0.27, 0.21, 0.145] },
  shines: [
    { at: [-60, 8], half: [24, 14], soft: 1.5, tone: [1.9, 1.84, 1.75] },
    { at: [61, 26], half: [22, 14], soft: 1.5, tone: [2.3, 2.42, 2.52] },
    { at: [0, 66], half: [39, 10], soft: 4, tone: [0.63, 0.61, 0.58] },
    { at: [-15, -45], half: [50, 16], soft: 6, tone: [0.06, 0.04, 0.025] },
  ],
}
/** The lamp, another one on the right, the ceiling, and the floor. */
const EVENING: Room = {
  ...{ above: [0.008, 0.008, 0.009], below: [0.005, 0.004, 0.003] },
  shines: [
    { at: [-27, 31], half: [13, 5.5], soft: 1.5, tone: [5.5, 4.2, 2.5] },
    { at: [63, 28], half: [23, 11], soft: 1.5, tone: [2.6, 1.9, 1.15] },
    { at: [0, 77], half: [45, 7], soft: 2, tone: [1.6, 1.28, 0.96] },
    { at: [-17, -28], half: [25, 7], soft: 1.5, tone: [0.22, 0.15, 0.09] },
  ],
}

export function bindBehind(
  gl: WebGL2RenderingContext,
  { at }: Program,
  { isDark }: Plan,
) {
  const { above, below, shines } = isDark ? EVENING : DAY
  const places = [
    ...[0, 1].flatMap((i) => [
      shines.map((shine) => shine.at[i]),
      shines.map((shine) => shine.half[i]),
    ]),
    shines.map(({ soft }) => soft),
  ]
  gl.uniform4fv(at('shineAt'), places.flat())
  gl.uniform3fv(
    at('shineTone'),
    shines.flatMap(({ tone }) => tone),
  )
  gl.uniform3fv(at('shineSky'), [...above, ...below])
}

/**
 * The room behind the reader, as brass and varnish show it. The light has a picture of it
 * for whatever is dull. In here its lamps and windows have edges, which is what makes a
 * polished edge gleam.
 */
export const behind = `
// For each of the four: how far to the right, how wide, how far up, how high, how soft.
uniform vec4 shineAt[5];
uniform vec3 shineTone[4], shineSky[2]; // How bright, and all around them above and below.

// How much of each one sees that far off its middle. It gives the same light when it is
// blurred, only over more of the room.
vec4 boxed(vec4 off, vec4 half_, vec4 soft){
  vec4 a = exp(half_ / soft), b = exp(min(abs(off) / soft, 60.));
  return (a - 1. / a) / (a + 1. / a + b + 1. / b);
}
// What one sees along r, blurred by so many degrees, which are never none.
vec3 behind(vec3 r, float blur){
  float side = degrees(atan(r.x, r.z)), up = degrees(asin(clamp(r.y, -1., 1.)));
  vec4 soft = shineAt[4] + blur, part = boxed(side - shineAt[0], shineAt[1], soft) * boxed(up - shineAt[2], shineAt[3], soft);
  return mix(shineSky[1], shineSky[0], 1. / (1. + exp(-up / (9. + .5 * blur))))
    + shineTone[0] * part.x + shineTone[1] * part.y + shineTone[2] * part.z + shineTone[3] * part.w;
}
`
