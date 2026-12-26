/**
 * What wood, brass and enamel have in common, for a shader that begins with the light of
 * the room: fine relief, what they mirror, and what the frame keeps the light off.
 */
export const gloss = `
uniform sampler2D noises, surroundings;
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

// How much is thrown back, which is more at a low glance.
float thrown(vec3 n, vec3 v, float straight){
  return straight + (1. - straight) * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
}

// The room behind the reader as a surface shows it that shines along r, from 0, almost a
// mirror, to 1. The picture has four of them one under the other, rougher and rougher.
vec3 mirrored(vec3 r, float rough){
  vec2 p = vec2(atan(r.x, r.z) * .1591549 + .5, clamp(acos(clamp(r.y, -1., 1.)) * .3183099, .004, .996));
  float at = clamp(rough, 0., 1.) * 3., low = min(floor(at), 2.);
  vec3 c = mix(textureLod(surroundings, vec2(p.x, (p.y + low) * .25), 0.).rgb,
    textureLod(surroundings, vec2(p.x, (p.y + low + 1.) * .25), 0.).rgb, at - low);
  return 12. * c * c * c;
}

// How far in a spot is from the edge of the frame, and how far along from its corner.
vec2 onFrame(vec2 p){
  vec2 c = min(p - edge.xy, edge.zw - p);
  return vec2(min(c.x, c.y), max(c.x, c.y));
}

// How much of the lamp gets past the frame's own top, on its left and its upper side,
// to what is further in and lower than that.
float overFrame(vec3 p, vec3 way){
  vec2 far = vec2(p.x - edge.x, edge.w - p.y);
  float down = max(front + HIGH - p.z, 0.), soft = .5 + LARGE * down;
  vec2 past = smoothstep(-soft, soft, far + vec2(way.x, -way.y) / way.z * down - TOP);
  return max(past.x * past.y, step(min(far.x, far.y), TOP));
}
`
