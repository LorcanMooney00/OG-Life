export const relief = `
// Tilt a normal by the slope of a height map, without stored tangents.
vec3 emboss(vec3 n, vec2 uv, vec2 slope){
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
  return normalize(n - (t * slope.x + s * slope.y) * k);
}

void relief(inout Surface s){
  if (kind == LEATHER) {
    vec2 g = st * grainScale;
    vec2 e = vec2(1. / 320., 0);
    vec2 pebble = vec2(texture(grain, g + e).r - texture(grain, g - e).r, texture(grain, g + e.yx).r - texture(grain, g - e.yx).r);
    vec2 press = vec2(
      texture(art, st + vec2(texel.x, 0)).r - texture(art, st - vec2(texel.x, 0)).r,
      texture(art, st + vec2(0, texel.y)).r - texture(art, st - vec2(0, texel.y)).r);
    s.n = emboss(s.n, g, pebble * .22 * (1. - s.gold * .75));
    s.n = emboss(s.n, st, press * 2.2);
  } else if (kind == WOOD) {
    vec2 e = vec2(1. / 1024., 0);
    s.n = emboss(s.n, st, .5 * vec2(texture(art, st + e).g - texture(art, st - e).g, texture(art, st + e.yx).g - texture(art, st - e.yx).g));
  }
}
`
