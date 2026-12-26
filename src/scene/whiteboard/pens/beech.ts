import { tone } from '../../room/paint'
import { polished } from './polished'

/** The eraser: its wood from the pores to where it is lightest, its felt the same way,
 * and the two inks that are in that. */
export const COLOURS = {
  pores: tone('#a26d3d', '#5b3e27'),
  beech: tone('#dcb480', '#947149'),
  shade: tone('#38342f', '#151413'),
  threads: tone('#b8afa2', '#67625d'),
  blue: tone('#1a49a6', '#7fa9da'),
  black: tone('#24282b', '#cfd0ca'),
}

export const beech = `
uniform sampler2D walnut, felt;
uniform vec3 pores, beech, shade, threads, blue, black;
${polished}
void main(){
  vec3 n = normalize(facing);
  vec4 grain = texture(walnut, st), thread = texture(felt, st);
  if (st.x < 5.) {
    // The grain of the walnut in lighter wood, whose pores are fine and hardly deep.
    vec3 c = mix(pores, beech, smoothstep(.05, .33, grain.g));
    n = normalize(n + vec3(0, (grain.a - .5) * .5, 0));
    result = shown(polished(c, n, .4, open));
    return;
  }
  // Felt swallows the light, but for the ends of its threads along the edge. Ink stays
  // on those rather than between them.
  vec3 c = mix(shade, threads, thread.r);
  vec2 ink = clamp(thread.gb * (.5 + .9 * thread.r), 0., .8);
  c = mix(mix(c, blue, ink.x), black, ink.y);
  float down = clamp((at.y - ledge) / 7., 0., 1.), seen = past(at, toLamp(at), boxFrom[0], boxTo[0]);
  vec3 light = lit(at, n, seen * open, open * (.45 + .55 * down));
  float edge = 1. - clamp(dot(n, normalize(viewer - at)), 0., 1.);
  result = shown(c * light * (.85 + .5 * edge * edge * edge));
}`
