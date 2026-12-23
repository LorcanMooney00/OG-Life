import type { Point } from '../geometry'

/** What kind of evening it is: how the lamp hangs, and the room around it. */
export type Evening = {
  /** How far off the lamp hangs, as a part of how wide its pool of light is. */
  away: number
  /** What is left of its light a long way outside the pool. */
  outside: number
  /** The soft light of the room, and what is left of that far from the lamp. */
  room: number
  dusk: number
  /** How much less warm than the lamp that is. 1 is no colour at all. */
  pale: number
}
/** At the shelf, and wherever nothing else is said. */
export const EVENING: Evening = {
  away: 2,
  outside: 0.13,
  room: 0.3,
  dusk: 1,
  pale: 0,
}

/**
 * Where the lamp hangs so that the middle of its pool lands at `pool`, with
 * whatever it lights this far back.
 */
export function hang(
  way: Point,
  [x, y, wide]: Point,
  depth: number,
  away: number,
): Point {
  const far = wide * away
  return [x + way[0] * far, y + way[1] * far, way[2] * far - depth]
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
uniform vec4 evening; // The rest of what \`Evening\` says, in the same order.

// How near the light is to the finished page's, which comes from one direction
// and is even all over. The page needs that early, to be easy to read.
float evened(){ return 1. - (1. - settle) * (1. - settle); }

vec3 toward(vec3 p){ return normalize(mix(normalize(hung - p), lamp, evened())); }

// About 1 in the middle of its pool of light, more towards the lamp, and hardly
// any far outside.
float pooling(vec3 p){
  vec3 to = hung - p;
  vec2 away = (p.xy - pool.xy) / pool.z, over = hung.xy - pool.xy;
  float near = dot(over, over) / (dot(lamp.xy, lamp.xy) * dot(to, to));
  return mix(near * mix(evening.x, 1., exp(-dot(away, away))), 1., evened());
}
`

/** The colour of the lamp, and the soft light of the room it hangs in. */
export const room = `
const float SWEEP_WIDE = 24.;    // The sheen on a cover. Higher is narrower.
const float SWEEP_LEATHER = .07; // How strong it is on the leather
const float SWEEP_FOIL = .8;     // and on the gold.
const float SWEEP_PALE = .3;     // 0 keeps the leather's own colour, 1 is white.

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

// The warmth is the last thing to leave, slowly, as the page comes closer.
float cooled(){ return 1. - sqrt(max(1. - settle, 0.)); }

vec3 lampColour(){ return mix(vec3(1.2, .98, .7), vec3(1), cooled()); }

// The soft light of the room. Paper stays cream in it, or it would look grey.
vec3 sky(float falloff){
  vec3 soft = mix(vec3(.98, .8, .66), vec3(.82), isPage() ? 0. : evening.w);
  float level = evening.y * mix(evening.z, 1., min(falloff, 1.));
  return mix(soft, vec3(1), cooled()) * mix(level, .28, evened());
}
`
