import type { Program } from '../program'
import type { Block, Plan } from './plan'

/**
 * The light that wall, floor and whiteboard are in: one large lamp high on the left, in
 * front, and what the room itself gives. All of it is in the room's own measure, so it
 * stays where it is while the reader walks past.
 */

/** Which way the lamp is, as over the shelf, and how far off. */
const LAMP = [-0.5, 0.62, 0.86]
const AWAY = 5200
/** Its colour and that of the room, and what is left of it far from its middle. */
const LOOKS = {
  light: { lamp: [0.66, 0.62, 0.55], sky: [0.42, 0.43, 0.45], dim: 0.62 },
  dark: { lamp: [0.98, 0.76, 0.52], sky: [0.3, 0.3, 0.34], dim: 0.24 },
}

export function bindLight(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const { bookcase, board, isDark, wall } = plan
  const { lamp, sky, dim } = LOOKS[isDark ? 'dark' : 'light']
  // Its light falls between the two, a little over the middle.
  const middle = [(bookcase.right + board.left) / 2, board.top]
  const [x, y, z] = LAMP.map((n) => n * AWAY)
  gl.uniform3f(at('lampAt'), middle[0] + x, middle[1] + y, wall + z)
  gl.uniform4f(at('poolAt'), middle[0], middle[1], 2600, 1700)
  gl.uniform4f(at('lampTone'), lamp[0], lamp[1], lamp[2], dim)
  gl.uniform3fv(at('skyTone'), sky)
  const boxes: Block[] = [bookcase, board]
  gl.uniform3fv(
    at('boxFrom'),
    boxes.flatMap(({ left, foot }) => [left, foot, wall]),
  )
  gl.uniform3fv(
    at('boxTo'),
    boxes.flatMap(({ right, top, front }) => [right, top, front]),
  )
}

/**
 * What each shader in the room gets of it. A surface that faces the reader in the middle
 * of the lamp's light is shown in just the colour that it has.
 */
export const light = `
uniform vec3 viewer;            // Where the reader's eyes are.
uniform vec3 lampAt, skyTone;
uniform vec4 poolAt, lampTone;  // Its middle and how far it reaches. What is left outside.
uniform vec3 boxFrom[2], boxTo[2]; // The bookcase and the board, which cast a shadow.
const float LARGE = .11;        // The lamp, for its distance: how soft shadows get.

vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }
vec3 toLamp(vec3 p){ return normalize(lampAt - p); }

// How much of the lamp one sees from there, past a box on the wall.
float past(vec3 p, vec3 way, vec3 from, vec3 to){
  float hidden = 0., deep = to.z - p.z;
  if (deep <= .5) return 1.;
  for (int i = 0; i < 8; i++) {
    float t = deep * (float(i) + .5) / 8. / way.z;
    vec2 q = p.xy + way.xy * t, r = vec2(max(LARGE * t, .8));
    vec2 inside = smoothstep(from.xy - r, from.xy + r, q) * (1. - smoothstep(to.xy - r, to.xy + r, q));
    hidden = max(hidden, inside.x * inside.y);
  }
  return 1. - hidden;
}
// The same past everything. What is part of the bookcase or the board leaves that out.
float shaded(vec3 p, vec3 way){
  return past(p, way, boxFrom[0], boxTo[0]) * past(p, way, boxFrom[1], boxTo[1]);
}
// How bright the lamp is there.
float pooled(vec3 p){
  vec2 d = (p.xy - poolAt.xy) / poolAt.zw;
  return mix(lampTone.w, 1., exp(-dot(d, d)));
}
// All the light on a spot that faces that way, with so much of the lamp in sight, and so
// open to the room.
vec3 lit(vec3 p, vec3 n, float seen, float open){
  vec3 way = toLamp(p);
  float key = max(dot(n, way), 0.) / way.z;
  return skyTone * open * (.8 + .2 * n.z + .12 * n.y) + lampTone.rgb * key * pooled(p) * seen;
}
// What shines on it from the room: the lamp, a window and the dim rest. Rough is wider.
vec3 around(vec3 r, vec3 p, float rough){
  float wide = .02 + rough * rough;
  float lamp = exp((dot(r, toLamp(p)) - 1.) / wide * 2.) / (1. + 6. * rough);
  vec2 pane = abs(vec2(r.x - .55, r.y - .12)) - vec2(.16, .34);
  float window = smoothstep(.02 + rough * .5, -.02, max(pane.x, pane.y)) * step(0., r.z) * .5;
  return skyTone * (.35 + .25 * r.y) + lampTone.rgb * lamp * 1.6 + skyTone * window;
}
vec4 shown(vec3 c){
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  return vec4(pow(max(c, 0.), vec3(1. / 2.2)) + grain / 255., 1);
}
`
