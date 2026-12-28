// Every surface is lit by the same lamp, so covers, pages and wood agree. Each
// kind of light has its own file in `light`; this puts them together.
import { GLASS, GLOW, head, LEATHER } from './kinds'
import { aloft } from './light/aloft'
import { apart } from './light/apart'
import { bloom } from './light/bloom'
import { clear } from './light/clear'
import { lamp, room } from './light/lamp'
import { mirror } from './light/mirror'
import { noise } from './light/noise'
import { occlusion, row } from './light/occlusion'
import { page } from './light/page'
import { relief } from './light/relief'
import { rich } from './light/rich'
import { rim } from './light/rim'
import { rough } from './light/rough'
import { scatter } from './light/scatter'
import { shadow } from './light/shadow'
import { sheet } from './light/sheet'
import { along, surface } from './light/surface'
import { tone } from './light/tone'
import { toReader } from './light/toReader'

export const vertex = `#version 300 es
${along}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float occlusion;
uniform vec4 model[4], camera[4];
uniform mediump int kind;
uniform float shelter;
${row}
${toReader}
out vec3 at, facing;
out vec2 st;
out float open;
centroid out vec4 within; // Facing and open, but never from beyond the edge of a face.
void main(){
  vec4 world = ALONG(model, position) + model[3];
  facing = ALONG(model, normal).xyz;
  // What shines says how far it is from its middle, as it faces nothing by itself. A ball of
  // glass was only made to be seen from the front, and tells how large it is.
  if (kind == ${GLOW}) world.xyz += toReader(facing, world.xyz - facing);
  else if (kind == ${GLASS} && uv.x > 1.) {
    vec3 turned = toReader(facing, world.xyz - facing * uv.x);
    world.xyz += turned * uv.x;
    facing += turned;
  }
  at = world.xyz;
  st = uv;
  open = occlusion;
  if (kind == ${LEATHER}) open *= row(at, normalize(facing), shelter);
  within = vec4(facing, open);
  gl_Position = ALONG(camera, world) + camera[3];
}`

export const fragment = (phone: boolean) =>
  head(phone) +
  surface +
  lamp +
  apart +
  noise +
  relief +
  rough +
  occlusion +
  sheet +
  shadow +
  aloft +
  scatter +
  page +
  room +
  rim +
  (phone ? '' : mirror) +
  bloom +
  tone +
  rich +
  `
out vec4 result;

// A soft window and a warm lamp for things to reflect. A rougher surface spreads
// them wider and dimmer. At .6 they are their plain size.
vec3 around(vec3 r, vec3 way, float rough){
  float r2 = rough * rough, wide = .3 + 5.4 * r2 * r2, spread = sqrt(wide);
  float disc = smoothstep(-.28, -.02, (dot(r, way) - 1.) / wide);
  float side = (r.y - .5) / spread;
  float strip = smoothstep(-.38, 0., side) * (1. - smoothstep(0., .45, side));
  return vec3(.17, .12, .085) + (vec3(1.3, 1.08, .76) * disc + vec3(.62, .52, .4) * strip) / spread;
}

${clear}
// Foil has a sharp edge. From further away than it was drawn for, a thin stroke of a
// letter covers only a part of each dot, and with such an edge it would be gone.
float foil(float gold){
  vec2 many = fwidth(st) / texel;
  return mix(smoothstep(.25, .7, gold), gold, smoothstep(1.2, 2.2, max(many.x, many.y)));
}
// The plain material, before any light reaches it.
Surface material(){
  Surface s;
  s.n = normalize(faced().xyz);
  bool behind = !gl_FrontFacing;
  if (kind == PAPER && behind) s.n = -s.n;
  s.flat_ = s.n;
  s.base = colour;
  s.print = vec4(0); s.height = .5; s.gold = 0.;
  if (kind == LEATHER) {
    s.height = hide();
    s.print = texture(art, st);
    // There is no foil inside a spine, which shows at the hinge of an open book.
    s.gold = behind ? 0. : foil(s.print.g);
    s.base *= .88 + .2 * s.height;
    s.base *= .55 + .9 * s.print.r;
  } else if (kind == PAPER) {
    s.base = linear(behind ? texture(back, vec2(1. - st.x, st.y)).rgb : texture(art, st).rgb);
  } else if (kind == EDGES) {
    float w = fwidth(st.y);
    float line = noise(vec2(floor(st.y * .9), 3.)) * .5 + noise(vec2(floor(st.y * .37), 9.)) * .5;
    s.base *= mix(1., .7 + .42 * line, clamp(1.4 - w, 0., 1.) * grainScale);
  } else if (kind == WOOD) {
    s.print = texture(art, st);
    s.height = s.print.g;
    s.base *= linear(s.print.rgb) * 1.25 * (grainScale < 1. ? rear : walnut);
  } else if (kind == BRICK) s.base *= linear(texture(art, st).rgb);
  else if (kind == BRASS) {
    s.gold = 1.;
    s.print = texture(art, st);
    s.base *= linear(s.print.rgb);
  }
  return s;
}

void main(){
  if (kind == GLOW) { result = litUp(); return; }
  vec3 v = normalize(vec3(0, 0, eye) - at);
  if (kind == GLASS) { result = glass(v); return; }
  Surface s = material();
  weather(s);
  relief(s);
  polish(s);

  float falloff = pooling(at);
  float deep = inside();
  float lit = mix(shade(s.flat_), kind == WOOD ? past(at) : 1., shelter), ao = occlude(s, falloff) * (1. - inner.z * deep);
  vec3 way = toward(at);
  float own = averted(s.flat_, way);
  lit *= 1. - own;
  float toLamp = dot(s.n, way);
  if (kind == PAPER) falloff = onPaper(falloff);
  vec3 bulb = lampColour() * falloff;
  // Paper facing the reader ends at exactly the page's own colour.
  float key = .72 / lamp.z;
  vec3 ambient = sky(falloff) * (.72 + .28 * s.flat_.z + .1 * s.flat_.y) * ao + cosy * deep;
  float direct = max(toLamp, 0.) * lit * key;
  vec3 bounced = bounce(toLamp, lit, falloff);
  if (kind == WINDOW) {
    result = overPage(bounced, lit, ao);
    return;
  }

  vec3 c = s.base * (ambient + bounced + bulb * direct * mix(.75, 1., ao));
  c += scatter(s, v, bulb * key, toLamp, lit);

  vec3 half_ = normalize(way + v);
  // Rounding can take \`nv\` past 1 on some phones, and \`pow\` then gives no number
  // at all, which shows as a black or white dot.
  float nh = max(dot(s.n, half_), 0.), nv = clamp(dot(s.n, v), .05, 1.), nl = max(toLamp, 0.);
  float a2 = s.rough * s.rough * s.rough * s.rough;
  float d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
  float fresnel = s.gloss + (1. - s.gloss) * pow(1. - max(dot(half_, v), 0.), 5.);
  vec3 shine = bulb * key * lit * nl * d * fresnel / (4. * mix(nl, 1., .5) * mix(nv, 1., .5));
  // The room itself is dimmer wherever the lamp does not reach, but for an end, which looks
  // out on all of the rest of it.
  float dusk = ao * (.35 + .65 * max(lit, own));
  vec3 seen = kind == PAPER ? vec3(0) : around(reflect(-v, s.n), way, s.rough);
  vec3 sheen = (seen * falloff * (1. - apart) + gleam) * dusk * (s.gloss * .7 + .4 * (1. - s.rough) * pow(1. - nv, 5.));
  vec3 sweep = vec3(0);
  if (kind == LEATHER) {
    if (isCover()) sweep = bulb * sweeping(dot(s.flat_, half_), toLamp) * lit;
    vec3 wax = polished(s.base);
    shine = (shine + sweep * SWEEP_LEATHER) * wax;
    sheen *= wax;
  }
  // From the room the lamp is hardly to be seen in the varnish.
  if (kind == WOOD) shine *= 1. - .85 * apart;
  // Dark oil under a polish colours whatever shines on it.
  if (kind == WOOD && grainScale > 1.) sheen *= vec3(1., .7, .44);
  c += shine + sheen;
#ifndef PHONE
  if (kind == WOOD) c += mirrored(s, v, dusk, sheen);
#endif

  if (s.gold > 0.) {
    vec3 leaf = vec3(1., .69, .32) * (kind == BRASS ? colour * linear(s.print.rgb) : vec3(1));
    vec3 g = leaf * (seen * .85 + vec3(.2) + bulb * direct * .5) * falloff * (.38 + .62 * lit) * mix(.6, 1., ao);
    c = mix(c, g + leaf * sweep * SWEEP_FOIL, s.gold);
  }
  c += rim(s, v, lit, falloff, ao);
  c += emissive(s, v, lit, falloff);
  c *= dim;
  // An open book has the colours of the page that it turns into.
  c = grade(c) + halo();
  result = vec4(mix(rich(c), c, settle) + (noise(gl_FragCoord.xy + 7.) - .5) / 255., 1);
}`
