import type { Program } from '../program'
import { bindDaylight, daylight } from './daylight'
import { lampOf, WAY } from './lamp'
import type { Plan } from './plan'
import { bindShade, shade } from './shade'

/** Hands a shader all of the light: the lamp, the sun, and what keeps them off. */
export function bindLight(
  gl: WebGL2RenderingContext,
  program: Program,
  plan: Plan,
) {
  const { at } = program
  const { from, pool, lamp, sky, dim } = lampOf(plan)
  const [x, y, z] = WAY
  gl.uniform3fv(at('lampAt'), from)
  gl.uniform4fv(at('poolAt'), pool)
  gl.uniform3f(at('poolLeans'), x / z, y / z, plan.wall)
  gl.uniform3fv(at('lampTone'), lamp)
  gl.uniform3fv(at('skyTone'), sky)
  gl.uniform2fv(at('dim'), dim)
  bindShade(gl, program, plan)
  bindDaylight(gl, program, plan)
}

/**
 * What each shader in the room gets of it. A surface that faces the reader in the middle
 * of the lamp's light is shown in just the colour that it has.
 */
export const light = `
uniform vec3 viewer;            // Where the reader's eyes are.
uniform vec3 lampAt, lampTone, skyTone;
uniform vec4 poolAt;            // The middle of its light on the wall, and how far it reaches.
uniform vec3 poolLeans;         // How it slants, and where the wall is.
uniform vec2 dim;               // What is left of the lamp and of the room outside.
const float STRAIGHT = ${(WAY[2] / Math.hypot(...WAY)).toFixed(4)}; // How squarely it falls on the wall.

vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }
vec3 toLamp(vec3 p){ return normalize(lampAt - p); }
${shade}
${daylight}
// How bright it is there, from 1 in the middle of the pool to 0 far outside. What stands
// before the wall is lit like the spot behind it that it keeps the light off.
float near(vec3 p){
  vec2 away = (p.xy - poolLeans.xy * (p.z - poolLeans.z) - poolAt.xy) / poolAt.zw;
  float part = 1. / (1. + dot(away, away));
  return part * sqrt(part);
}
float pooled(vec3 p){ return mix(dim.x, 1., near(p)); }
// All the light on a spot that faces that way, with so much of the lamp in sight, and so
// open to the room.
vec3 lit(vec3 p, vec3 n, float seen, float open){
  float pool = near(p), key = max(dot(n, toLamp(p)), 0.) / STRAIGHT;
  // Where the shadow begins, the light that is left is a little warmer.
  vec3 lamp = lampTone * (seen + seen * (1. - seen) * vec3(.14, 0, -.12));
  return skyTone * (mix(dim.y, 1., pool) * open * (.8 + .2 * n.z + .12 * n.y)) + lamp * (key * mix(dim.x, 1., pool)) + sunny(p, n);
}
// The same for something that is read, where it hardly changes from one end to the other.
vec3 calm(vec3 light){ return mix(vec3(1), light, .3); }
// What shines on it from the room: the lamp, a window and the dim rest. Rough is wider.
vec3 around(vec3 r, vec3 p, float rough){
  float wide = .02 + rough * rough;
  float lamp = exp((dot(r, toLamp(p)) - 1.) / wide * 2.) / (1. + 6. * rough);
  vec2 pane = abs(vec2(r.x - .55, r.y - .12)) - vec2(.16, .34);
  float window = smoothstep(.02 + rough * .5, -.02, max(pane.x, pane.y)) * step(0., r.z) * .5;
  return skyTone * (.35 + .25 * r.y) + lampTone * lamp * 1.6 + skyTone * window;
}

// Different at every dot, and even over a few of them, to hide the steps of the screen.
float speck(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec4 shown(vec3 c){
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  float grain = speck(gl_FragCoord.xy) + speck(gl_FragCoord.yx + 41.) - 1.;
  return vec4(pow(max(c, 0.), vec3(1. / 2.2)) + grain / 255., 1);
}
`
