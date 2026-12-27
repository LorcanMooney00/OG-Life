import { bindings } from '../../lib/bindings'
import type { Point } from '../geometry'
import type { Place } from '../things/thing'

// How much light things take from each other when they are close. 0 is none.
/** Between the books, and at their feet. */
const ROW = 0.78
/** On a page with another sheet leaning over it. */
const FOLD = 0.6
/** In the groove where a cover bends. */
const GROOVE = 0.3
/** What is left of the soft light on the shelf, far away from the lamp. */
const CORNER = 0.05

type Room = {
  k: number
  stout: number
  deck: number
  books: { x: number; z: number }[]
  jar: Place
}

/**
 * What crowds a book in the row, for `occlude`: the ones on its left and right
 * (nearest side, front, top), then the shelf (height, front, scale, and how
 * much all of it counts). The one going `out` leaves more and more room.
 */
export function beside(
  { k, stout, deck, books, jar }: Room,
  raised: number[],
  i: number,
  [x, y, z]: Point,
  out = -1,
  pull = 0,
) {
  const next = (side: number) => {
    const j = i + side
    if (j === bindings.length) {
      // The row goes on with the jar. Light goes through its glass, so only the pens count,
      // which stand further off than its side and lean out over it.
      const [across, , back] = jar.at
      return [across + x - 22 * stout, back + z, deck + y + 150 * stout, 0]
    }
    if (!bindings[j]) {
      // It begins at a bookend.
      const edge = side * ((bindings[i].thick * stout) / 2 + 5.5 * k)
      return [books[i].x + x + edge, z - 8 * k, deck + y + 178 * k, 0]
    }
    const { thick, tall } = bindings[j]
    const gone = j === out ? 400 * pull ** 3 : 0
    return [
      books[j].x + x - side * ((thick * stout) / 2 - gone * k),
      // Spines are round, so they stand proud a little further back.
      books[j].z + z + 58 * raised[j] * k - 0.085 * thick * stout,
      deck + y + (tall + 15 * raised[j]) * k,
      0,
    ]
  }
  return [...next(-1), ...next(1), deck + y, 40 * k + z, k, 1]
}

/**
 * How open a page is, `u` of the way out from the spine, when another sheet
 * bound beside it leans over it at an angle.
 */
export function fold(u: number, angle: number) {
  const past = u - Math.cos(angle)
  const rise = Math.sin(angle)
  const lost = 0.5 - past / (2 * Math.sqrt(past * past + rise * rise + 1e-6))
  // Squared, so only tight places darken and an open page stays bright.
  return 1 - FOLD * lost * lost
}

const glsl = (n: number) => n.toFixed(3)

/**
 * How the row shades a book. A spine has corners enough to carry this, so the
 * vertex shader does it there; the plain boards beside it go pixel by pixel.
 */
export const row = `
// What stands close to a book in the row, from \`beside\`. All zero when nothing
// does.
uniform vec4 crowd[3];

float row(vec3 spot, vec3 face, float away){
  vec4 left = crowd[0], right = crowd[1], shelf = crowd[2];
  float k = shelf.z, snug = ${glsl(ROW)} * shelf.w * (1. - away);
  if (snug <= 0.) return 1.;
  // The books on either side and the shelf below, all at once: how far off
  // each one is, how far it rises past this spot, and the lean towards it.
  vec3 far = max(vec3(spot.x - left.x, right.x - spot.x, spot.y - shelf.x), .5 * k);
  vec3 tall = min(vec3(left.y, right.y, shelf.y) - spot.z, 26. * k);
  vec3 to = vec3(-face.x, face.x, -face.y);
  vec3 lost = .5 + .5 * (to * tall - face.z * far) * inversesqrt(far * far + tall * tall);
  lost *= step(0., to * far + face.z * tall) * 900. * k * k / (900. * k * k + far * far);
  // A shorter book hides nothing above its top.
  lost.xy *= clamp((vec2(left.z, right.z) - spot.y) / (far.xy + 6. * k) * .5 + .5, 0., 1.);
  vec3 kept = 1. - snug * lost;
  return kept.x * kept.y * kept.z;
}
`

export const occlusion = `
${row}

// For the desk, in \`aloft\`.
bool isDesk();
float roomy(vec3 p);

// How much of the room's soft light reaches this spot, from 0 to 1. \`falloff\` is
// how much of the lamp's does.
float occlude(Surface s, float falloff){
  float o = faced().w;
  if (kind == WOOD) {
    if (isDesk()) return o * roomy(at);
    // The bookcase has no light but the lamp's, so what the room throws back is
    // gone from the corners too.
    return o * mix(${glsl(CORNER)}, 1., min(falloff, 1.));
  }
  if (kind == PLAIN) o *= row(at, s.flat_, shelter);
  if (kind == LEATHER) o *= 1. - ${glsl(GROOVE)} * (1. - smoothstep(.17, .34, s.print.r));
  return o;
}
`
