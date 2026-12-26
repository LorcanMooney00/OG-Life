/** The light on what lies on the ledge, which is of walnut, as is what is behind it. */
export const polished = `
uniform float ledge; // How high up it lies.
uniform sampler2D surroundings;
const vec3 WALNUT = vec3(.17, .066, .026);

// The room behind the reader, from 0, almost a mirror, to 1.
vec3 roomSeen(vec3 r, float rough){
  vec2 p = vec2(atan(r.x, r.z) * .1591549 + .5, clamp(acos(clamp(r.y, -1., 1.)) * .3183099, .004, .996));
  float at_ = clamp(rough, 0., 1.) * 3., low = min(floor(at_), 2.);
  vec3 c = mix(textureLod(surroundings, vec2(p.x, (p.y + low) * .25), 0.).rgb,
    textureLod(surroundings, vec2(p.x, (p.y + low + 1.) * .25), 0.).rgb, at_ - low);
  return 12. * c * c * c;
}
// The lamp in it, which is a large one, so it is long and thin on what is round. It is
// never thinner than a dot, or it would flicker. For that one says how far the surface
// turns from one dot to the next.
vec3 gleam(vec3 r, vec3 way, float rough, float turns){
  vec2 a = r.yz * inversesqrt(max(dot(r.yz, r.yz), 1e-4)), b = way.yz * inversesqrt(max(dot(way.yz, way.yz), 1e-4));
  float over = a.x * b.y - a.y * b.x, high = .1, soft = .03 + rough * rough + turns;
  float line = 1. - smoothstep(max(high - soft, 0.), high + soft, abs(over));
  float wide = 1. - smoothstep(.2, .9, abs(r.x - way.x * .4));
  return lampTone * (line * wide * smoothstep(0., .4, dot(a, b)) * high / (high + soft) * 14.);
}

// Its colour in all of the light, for a surface that is this rough, and that shines so
// much when seen straight on. How open it is says what of the thing itself is in the way.
vec3 polished(vec3 base, vec3 n, float turns, float rough, float shine, float open){
  vec3 v = normalize(viewer - at), way = toLamp(at), r = reflect(-v, n);
  open = clamp(open, 0., 1.);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * smoothstep(.2, .8, open);
  // The closer to the ledge, the less light there is on that to be thrown back.
  float down = .5 - .5 * n.y, high = clamp((at.y - ledge) / 13., 0., 1.);
  vec3 wood = WALNUT * (skyTone + lampTone * pooled(at) * .6) * (.25 + .75 * high);
  vec3 light = lit(at, n, seen, open * (1. - .9 * down)) + wood * down * 1.5;
  vec3 lamp = gleam(r, way, rough, turns) * seen;
  // Where a dot goes round more of a curve it is as if that were rougher.
  float edge = pow(1. - clamp(dot(n, v), 0., 1.), 5.), part = shine * (1. + 12. * edge * (1. - rough));
  rough = sqrt(sqrt(min(rough * rough * rough * rough + .5 * turns * turns, 1.)));
  float room = smoothstep(-.05, .3, r.y) * smoothstep(-.6, .1, r.z);
  vec3 mirrored = mix(wood, roomSeen(r, rough), room) + lamp;
  return base * light * (1. - part) + mirrored * part * (.3 + .7 * open);
}
`
