// Every surface is lit by the same lamp, so covers, pages and wood agree.
export const depthVertex = `#version 300 es
layout(location=0) in vec3 position;
uniform mat4 model, light;
void main(){ gl_Position = light * model * vec4(position, 1.); }`

export const depthFragment = `#version 300 es
void main(){}`

export const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float occlusion;
uniform mat4 model, camera;
out vec3 at, facing;
out vec2 st;
out float open;
void main(){
  vec4 world = model * vec4(position, 1.);
  at = world.xyz;
  facing = mat3(model) * normal;
  st = uv;
  open = occlusion;
  gl_Position = camera * world;
}`

export const PLAIN = 0
export const LEATHER = 1
export const PAPER = 2
export const EDGES = 3
/** Draws only the shadow, leaving the real page visible underneath. */
export const WINDOW = 4
export const WOOD = 5
export const BRASS = 6

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 at, facing;
in vec2 st;
in float open;
uniform int kind;
uniform vec3 colour, lamp, pool;
uniform vec2 texel;
uniform float eye, reach, settle, grainScale, dim, shelter;
uniform mat4 light;
uniform sampler2D art, back, grain, depths;
uniform sampler2DShadow shadows;
out vec4 result;

vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }

float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

// Wide shadows far from what casts them, crisp ones where things touch.
float shade(vec3 n){
  vec3 p = (light * vec4(at + n * 2.5, 1.)).xyz * .5 + .5;
  if (any(lessThan(p, vec3(0))) || any(greaterThan(p, vec3(1)))) return 1.;
  float turn = 6.2831853 * noise(gl_FragCoord.xy), gap = 0., found = 0.;
  for (int i = 0; i < 6; i++) {
    float a = turn + float(i) * 2.3999632;
    float d = texture(depths, p.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 6.) * 46. / reach).r;
    if (d < p.z - .0006) { gap += p.z - d; found++; }
  }
  if (found == 0.) return 1.;
  float radius = clamp(gap / found * reach * .3, 1.4, 34.) / reach, lit = 0.;
  for (int i = 0; i < 16; i++) {
    float a = turn + float(i) * 2.3999632;
    lit += texture(shadows, vec3(p.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 16.) * radius, p.z - .0006));
  }
  return lit / 16.;
}

// Tilt a normal by the slope of a height map, without stored tangents.
vec3 emboss(vec3 n, vec2 uv, vec2 slope){
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
  return normalize(n - (t * slope.x + s * slope.y) * k);
}

// A soft window and a warm lamp for the gold to reflect.
vec3 room(vec3 r){
  float bulb = smoothstep(.72, .98, dot(r, lamp));
  float strip = smoothstep(.12, .5, r.y) * (1. - smoothstep(.5, .95, r.y));
  return vec3(.17, .12, .085) + vec3(1.3, 1.08, .76) * bulb + vec3(.62, .52, .4) * strip;
}

void main(){
  vec3 n = normalize(facing), v = normalize(vec3(0, 0, eye) - at);
  bool behind = !gl_FrontFacing;
  if (kind == ${PAPER} && behind) n = -n;
  vec3 base = colour, flat_ = n;
  float rough = .8, gloss = .03, gold = 0.;

  if (kind == ${LEATHER}) {
    vec2 g = st * grainScale;
    vec2 e = vec2(1. / 320., 0);
    float h = texture(grain, g).r;
    vec2 pebble = vec2(texture(grain, g + e).r - texture(grain, g - e).r, texture(grain, g + e.yx).r - texture(grain, g - e.yx).r);
    vec4 a = texture(art, st);
    vec2 press = vec2(
      texture(art, st + vec2(texel.x, 0)).r - texture(art, st - vec2(texel.x, 0)).r,
      texture(art, st + vec2(0, texel.y)).r - texture(art, st - vec2(0, texel.y)).r);
    gold = smoothstep(.25, .7, a.g);
    n = emboss(n, g, pebble * .22 * (1. - gold * .75));
    n = emboss(n, st, press * 2.2);
    base *= .88 + .2 * h;
    base *= .55 + .9 * a.r;
    rough = .46 + .14 * (1. - h);
    gloss = .045;
  } else if (kind == ${PAPER}) {
    base = linear(behind ? texture(back, vec2(1. - st.x, st.y)).rgb : texture(art, st).rgb);
    rough = .95; gloss = .012;
  } else if (kind == ${EDGES}) {
    float w = fwidth(st.y);
    float line = noise(vec2(floor(st.y * .9), 3.)) * .5 + noise(vec2(floor(st.y * .37), 9.)) * .5;
    base *= mix(1., .7 + .42 * line, clamp(1.4 - w, 0., 1.));
    rough = .9; gloss = .015;
  } else if (kind == ${WOOD}) {
    vec3 w = texture(art, st).rgb;
    vec2 e = vec2(1. / 1024., 0);
    n = emboss(n, st, .5 * vec2(texture(art, st + e).g - texture(art, st - e).g, texture(art, st + e.yx).g - texture(art, st - e.yx).g));
    base *= linear(w) * 1.25;
    rough = .42 + .25 * (1. - w.g); gloss = .04;
  } else if (kind == ${BRASS}) { gold = 1.; rough = .4; }

  float lit = mix(shade(flat_), 1., shelter);
  float facingLamp = dot(n, lamp);
  float falloff = mix(mix(.13, 1., exp(-dot((at.xy - pool.xy) / pool.z, (at.xy - pool.xy) / pool.z))), 1., settle);
  vec3 bulb = mix(vec3(1.2, .98, .7), vec3(1), settle) * falloff;
  vec3 sky = mix(vec3(.98, .8, .66), vec3(1.), settle) * mix(.3, .28, settle);
  // Paper facing the reader ends at exactly the page's own colour.
  float key = .72 / lamp.z;
  vec3 ambient = sky * (.72 + .28 * flat_.z + .1 * flat_.y) * open;
  float direct = max(facingLamp, 0.) * lit * key;
  // Open pages bounce light back into their own shadows.
  bool sheet = kind == ${PAPER} || kind == ${WINDOW} || kind == ${EDGES};
  vec3 bounce = sheet ? vec3(.36, .29, .215) * (facingLamp > 0. ? (1. - lit) * facingLamp : .5) * falloff : vec3(0);

  if (kind == ${WINDOW}) {
    vec3 seen = pow((.28 + .72 * lit + bounce) * mix(.72, 1., open), vec3(1. / 2.2));
    float veil = 1. - seen.b;
    result = vec4(max(seen - (1. - veil), 0.) * .8, veil);
    return;
  }

  vec3 c = base * (ambient + bounce + bulb * direct * mix(.75, 1., open));
  // Light glows through a lifted sheet.
  if (kind == ${PAPER}) c += base * vec3(1., .8, .55) * bulb * max(-facingLamp, 0.) * key * .42;

  vec3 half_ = normalize(lamp + v);
  float nh = max(dot(n, half_), 0.), nv = max(dot(n, v), .05), nl = max(facingLamp, 0.);
  float a2 = rough * rough * rough * rough;
  float d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
  float fresnel = gloss + (1. - gloss) * pow(1. - max(dot(half_, v), 0.), 5.);
  c += bulb * key * lit * nl * d * fresnel / (4. * mix(nl, 1., .5) * mix(nv, 1., .5));
  if (kind != ${PAPER}) c += room(reflect(-v, n)) * falloff * open * (gloss * .7 + .16 * pow(1. - nv, 5.)) * (.35 + .65 * lit);

  vec3 colourOfMetal = kind == ${BRASS} ? colour : vec3(1);
  if (gold > 0.) {
    vec3 leaf = vec3(1., .69, .32) * colourOfMetal;
    vec3 g = leaf * (room(reflect(-v, n)) * .85 + vec3(.2) + bulb * direct * .5) * falloff * (.38 + .62 * lit) * mix(.6, 1., open);
    c = mix(c, g, gold);
  }
  c *= dim;
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  result = vec4(pow(max(c, 0.), vec3(1. / 2.2)) + (noise(gl_FragCoord.xy + 7.) - .5) / 255., 1);
}`
