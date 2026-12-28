import { BARE } from '../bricks/palette'
import { plate } from '../bricks/plate'

/** The strengths to tune. Lengths are in the scene's own units. */
export const tuning = {
  /** How wide the lamp is for its distance: softness gained per step away. */
  LAMP: 0.1875,
  /** Limits on that softness. */
  SHARPEST: 1.4,
  WIDEST: 34,
  /** How far off the surface to look from, and how much height to ignore. */
  LIFT: 0.4,
  SLACK: 0.2,
  /**
   * Also ignore things this much lower than whatever casts the shadow, or a
   * round spine would shade itself.
   */
  LOW: 0.1,
  /** How far apart to read when looking straight at the lamp. */
  AHEAD: 3,
}
/** Spots across the map. */
export const SIZE = { phone: 1024, other: 2048 }

/** How a surface finds out what is in the shade, from the map that `Shadows` draws. */
export const shadow = `
${Object.entries(tuning)
  .map(([name, value]) => `const float SHADE_${name} = ${value.toFixed(4)};`)
  .join('\n')}
uniform highp sampler2D depths, heights;
uniform sampler2DShadow shadows;
uniform vec3 mapAxes[2]; // One step across and along the map, in the scene.
uniform vec4 mapDisc;    // The face of the lamp laid over the map: its width, then its height.
uniform vec2 mapEdge;    // How far from the middle of the map its shadows can reach.

// Where to read a soft shadow. Each set is used four times, a quarter turn
// apart, by the four pixels of a block. The first four spots ring the edge, so
// if they all agree there is nothing more to find.
#ifdef PHONE
const float SHADE_SIZE = ${SIZE.phone}.;
const int SHADE_SPOTS = 8;
const vec2 SHADE_SPOT[SHADE_SPOTS] = vec2[](vec2(.94, 0), vec2(.665, .665), vec2(-.398, -.379), vec2(.413, -.066),
  vec2(-.742, .3), vec2(-.358, .736), vec2(.177, -.188), vec2(.651, .053));
#else
const float SHADE_SIZE = ${SIZE.other}.;
const int SHADE_SPOTS = 12;
const vec2 SHADE_SPOT[SHADE_SPOTS] = vec2[](vec2(.94, 0), vec2(.665, .665), vec2(-.542, -.049), vec2(.233, -.276),
  vec2(-.455, -.247), vec2(.161, .056), vec2(.44, .548), vec2(-.234, -.487),
  vec2(.743, -.125), vec2(.182, -.783), vec2(-.348, -.789), vec2(-.422, .72));
#endif

// The average over a block of four pixels, which are always worked out together.
// Some phones only compare one row and one column, so there it is of those three.
// \`fold\` is how much each pixel counts, and turns their difference into a sum.
vec2 pooled(vec2 v, vec2 fold, bool whole){
  vec2 row = dFdx(v * fold.x), column = dFdy((whole ? row : v) * fold.y);
  return whole ? column : row + column;
}
float pooled(float v, vec2 fold, bool whole){
  float row = dFdx(v * fold.x), column = dFdy((whole ? row : v) * fold.y);
  return whole ? column : row + column;
}

${plate}
// Whether light from one spot on the lamp gets here.
float peek(int i, vec3 p, vec3 wide, vec3 tall){
  return textureLod(shadows, p + wide * SHADE_SPOT[i].x + tall * SHADE_SPOT[i].y, 0.);
}

// Wide shadows far from what casts them, crisp ones where things touch. Call it
// for every pixel of a shape: it compares each with its neighbours.
float mapped(vec3 n){
  float up = dot(n, lamp);
  vec3 off = at + n * SHADE_LIFT, p = (ALONG(light, off) + light[3]).xyz * .5 + .5;
  // How the surface slopes away under the spots, so it does not shade itself.
  vec2 slope = vec2(dot(n, mapAxes[0]), dot(n, mapAxes[1])) / (reach * max(up, .03));
  float slack = dot(abs(slope), vec2(1.5 / SHADE_SIZE)) + SHADE_SLACK / reach;

  // Most places have nothing standing over them, or lie deep in shadow.
  vec2 near = textureLod(heights, p.xy, 0.).rg - 1. + p.z;
  bool dark = up < .01 || near.y > slack + length(vec2(dot(slope, mapDisc.xy), dot(slope, mapDisc.zw))) * SHADE_WIDEST;
  // Past the map nothing can throw a shadow, and reading there would only repeat
  // whatever is at its edge.
  bool sure = dark || near.x < SHADE_SLACK / reach + 1. / 1023. || any(greaterThan(abs(p.xy - .5), mapEdge));
  float lit = dark ? 0. : 1.;

  // Which way the other pixels of this block lie. The four share what they
  // find, so if one has to look they all do.
  vec2 place = fract(gl_FragCoord.xy * .5) - .5;
  vec2 side = -sign(place * vec2(dFdx(place.x), dFdy(place.y)));
  float turned = side.x * side.y;
  bool whole = abs(dFdy(dFdx(turned))) > .5;
  // With three of them, one is in the row and in the column, so it counts half
  // in each. The one in neither only shows what they find. \`part\` is 1 for being
  // in the column and in the row, and -1 for not.
  vec2 part = whole ? vec2(0) : side * vec2(dFdy(turned), dFdx(turned)) * -.5;
  vec2 fold = -side * (whole ? .5 : part.x + part.y > 1. ? 1. / 6. : 1. / 3.);
  // Light skimming a surface fades out before the surface turns away from it.
  float skim = smoothstep(0., .15, up);
  // The whole block stops here or none of it does, so comparing is still safe.
  if (pooled(sure ? 0. : 1., fold, whole) < .1) return pooled(lit, fold, whole) * skim;

  // Neighbouring blocks look in very different directions, so what one misses
  // the next one finds, and the eye sees their average.
  ivec2 block = ivec2(gl_FragCoord.xy + min(side, 0.)) >> 1, mixed = ivec2(block.x ^ block.y, block.y);
  ivec2 bits = (mixed & 1) * 4 + (mixed >> 1 & 1);
  float turn = float(bits.x * 2 + bits.y);
  vec2 way = normalize(vec2(16. - turn, turn)) * .70710678;
  vec2 spin = side * way.x + vec2(-side.y, side.x) * way.y;
  // Three of them look a third of a turn apart, or one side of the lamp would be
  // missing and the long shadow of a shelf would break up into dots.
  float aside = (part.x - part.y) * .5 * turned;
  spin = mix(spin, spin * .8660254 + vec2(-spin.y, spin.x) * .5 * aside, abs(aside));
  vec4 disc = mapDisc * spin.x + vec4(mapDisc.zw, -mapDisc.xy) * spin.y;
  vec2 lean = vec2(dot(slope, disc.xy), dot(slope, disc.zw));

  // How far off the thing straight ahead is. With nothing ahead, go by the
  // tallest thing near.
  float gap = (p.z + lean.x * SHADE_AHEAD - slack - textureLod(depths, p.xy + disc.xy * SHADE_AHEAD, 0.).r) * reach;
  // A bare plate skips whatever is too near. This is asked only here, as any choice
  // further up makes the whole shelf dearer.
  if (isPlate()) {
    float over = leftOut();
    gap -= over;
    p.z -= over / reach;
  }
  vec2 ahead = pooled(gap > 0. ? vec2(gap, 1) : vec2(0), fold, whole);
  gap = ahead.x + (1. - ahead.y) * max(near.x, 0.) * reach;
  float radius = clamp(gap * SHADE_LAMP, SHADE_SHARPEST, SHADE_WIDEST);
  vec3 wide = vec3(disc.xy, lean.x) * radius, tall = vec3(disc.zw, lean.y) * radius;
  p.z -= slack + SHADE_LOW * gap / reach;
  lit = 0.;
  for (int i = 0; i < 4; i++) lit += peek(i, p, wide, tall) / 4.;
  float first = pooled(lit, fold, whole);
  if (first > .001 && first < .999) {
    lit *= 4.;
    for (int i = 4; i < SHADE_SPOTS; i++) lit += peek(i, p, wide, tall);
    lit /= float(SHADE_SPOTS);
  }
  return pooled(lit, fold, whole) * skim;
}

// How much of the lamp reaches this spot. A sheet lit from behind takes its
// light on the other face. \`leaves\` is asked for in one place only, because each
// one is a copy of all that code, to build and to draw.
float shade(vec3 n){
  if (shelter >= 1.) return 1.;
  float lit;
  if (kind == PAPER || kind == WINDOW) lit = smoothstep(0., .15, abs(dot(n, lamp)));
  else {
    float wide = length(fwidth(st)) * ${BARE.studs.toFixed(1)};
    lit = mapped(n);
    if (isPlate()) lit = both(lit, plate(wide));
  }
  return kind == LEATHER ? lit : lit * leaves(at);
}
`
