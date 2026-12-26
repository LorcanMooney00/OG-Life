/**
 * What wood, brass and enamel have in common, for a shader that begins with the light of
 * the room: fine relief, how the lamp shines in them, what they mirror, and what the
 * frame keeps the light off.
 */
export const gloss = `
uniform sampler2D noises;
uniform vec4 edge;    // The outer edge of the frame: left, foot, right, top.
uniform float front;  // Where the enamel is.
const float HIGH = 7.5, TOP = 10.; // How high the frame is over that, and until where.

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

// The room as one sees it mirrored: a dark floor, a light ceiling, a tall window on the
// right, and the lamp. The rougher it is, the more they run into each other.
vec3 mirrored(vec3 r, vec3 way, float rough){
  float wide = .14 + .9 * rough;
  float up = r.y * inversesqrt(r.y * r.y + wide * wide);
  float dim = up > 0. ? mix(.3, .85, up) : mix(.3, .07, -up);
  vec2 pane = (vec2(.13, .42) - abs(vec2(r.x - .62, r.y - .1))) / wide;
  pane = .5 + .5 * pane * inversesqrt(1. + pane * pane);
  float lamp = exp((dot(r, way) - 1.) * 2. / (.03 + rough * rough));
  return skyTone * 2. * (dim + 1.3 * pane.x * pane.y * step(0., r.z)) + lampTone * lamp * 2.2 / (1. + 5. * rough);
}

// How far in a spot is from the edge of the frame, and how far along from its corner.
vec2 onFrame(vec2 p){
  vec2 c = min(p - edge.xy, edge.zw - p);
  return vec2(min(c.x, c.y), max(c.x, c.y));
}

// How much of the lamp gets past the frame's own top, on its left and its upper side.
float overFrame(vec3 p, vec3 way){
  vec2 far = vec2(p.x - edge.x, edge.w - p.y);
  float down = max(front + HIGH - p.z, 0.), soft = .5 + LARGE * down;
  vec2 past = far + vec2(way.x, -way.y) / way.z * down - TOP;
  past = max(smoothstep(-soft, soft, past), step(far, vec2(TOP)));
  return past.x * past.y;
}
`
