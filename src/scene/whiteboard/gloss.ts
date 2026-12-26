/**
 * What wood, brass and enamel have in common, for a shader that begins with the light of
 * the room: fine relief, and how the lamp shines in them.
 */
export const gloss = `
uniform sampler2D noises;

// Tilts a normal by a slope along each direction of the texture. A slope of 1 is 45 degrees.
vec3 emboss(vec3 n, vec2 uv, vec2 slope){
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  vec2 k = slope * inversesqrt(max(vec2(dot(t, t), dot(s, s)), 1e-20));
  return normalize(n - (t * k.x + s * k.y) * sign(dot(dx, a)));
}

// The lamp in something that is so rough. As the lamp is large, it is never a hard spot.
float glint(vec3 n, vec3 v, vec3 way, float rough){
  vec3 between = normalize(way + v);
  float nh = max(dot(n, between), 0.), nl = max(dot(n, way), 0.), nv = max(dot(n, v), 0.);
  float a = rough * rough, wide = a + .5 * LARGE, w = wide * wide;
  float d = nh * nh * (w - 1.) + 1.;
  return a * a / (d * d) * nl / ((nl + 1.) * (nv + 1.));
}

// How much is thrown back, which is more at a low glance.
float thrown(vec3 n, vec3 v, float straight){
  return straight + (1. - straight) * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
}
`
