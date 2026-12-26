import { tone } from '../../room/paint'
import { FELT, LAYERS } from './eraser'
import { polished } from './polished'

/** The eraser: its wood from the pores to where it is lightest, its felt the same way,
 * and the two inks that are in that. */
export const COLOURS = {
  pores: tone('#a26d3d', '#93622f'),
  beech: tone('#dcb480', '#d3a869'),
  depths: tone('#38342f', '#2a2724'),
  threads: tone('#b8afa2', '#a09890'),
  blue: tone('#1a49a6', '#7fa9da'),
  black: tone('#24282b', '#cfd0ca'),
}

export const beech = `
uniform sampler2D walnut, felt;
uniform vec3 pores, beech, depths, threads, blue, black;
${polished}
void main(){
  vec3 n = normalize(facing);
  float isFelt = step(5., st.x);
  // The grain of the walnut in lighter wood, whose pores are fine and hardly deep.
  vec4 grain = texture(walnut, st);
  vec3 wood = mix(pores, beech, smoothstep(.05, .33, grain.g));
  n = normalize(n + vec3(0, (grain.a - .5) * .5 * (1. - isFelt), 0));

  // Felt swallows the light, but for the ends of its threads along the edge. Ink stays
  // on those rather than between them.
  vec4 thread = texture(felt, st);
  vec3 c = mix(depths, threads, thread.r);
  vec2 ink = clamp(thread.gb * (.5 + .9 * thread.r), 0., .8);
  c = mix(mix(c, blue, ink.x), black, ink.y);
  // The lines between its layers, for as long as one can tell them apart.
  float high = (at.y - ledge) / ${(FELT / LAYERS).toFixed(2)}, each = fwidth(high);
  float off = abs(fract(high + .5) - .5), line = sqrt(.01 + .3 * each * each);
  c *= 1. - .75 * .1 / line * exp(-off * off / (line * line)) * step(.5, high);
  float edge = 1. - clamp(dot(n, normalize(viewer - at)), 0., 1.);
  c *= (.85 + .5 * edge * edge * edge) * (.5 + .5 * clamp(high / ${LAYERS}., 0., 1.));
  result = shown(polished(mix(wood, c, isFelt), n, length(fwidth(facing)), mix(.4, 1., isFelt), .04 * (1. - isFelt), open));
}`
