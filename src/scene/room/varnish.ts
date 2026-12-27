import { BAR, FALLS, PANE } from './daylight'

const n = (value: number) => value.toFixed(4)

/**
 * What the varnish of the floor mirrors: the wall with all that is on it. There is no
 * second picture of the room for that. It is worked out where the mirrored ray meets the
 * wall, and as the varnish is dull, everything is the softer the further it is from there.
 */
export const varnish = `
uniform vec3 wallTone, woodTone, boardTone, panelTone; // The colours of what is there.
uniform float railAt;

// How much of a box one sees along a ray that is at \`a\` where its front is, and at \`b\`
// at the wall.
float covers(vec2 a, vec2 b, vec3 from, vec3 to, vec2 blur){
  vec4 in_ = eased(vec4(max(a.x, b.x) - from.x, to.x - min(a.x, b.x), max(a.y, b.y) - from.y, to.y - min(a.y, b.y)) / blur.xxyy);
  return in_.x * in_.y * in_.z * in_.w;
}
// The light of the window on the wall, drawn out into two long streaks to the reader, one
// for each half of it. They are always right under the window, so they slide over the
// boards as one walks past.
vec3 streaks(vec2 wall, float tall, float blur){
  const float pane = ${n(PANE[0])}, next = ${n(PANE[0] + BAR)};
  float x = (wall.x - sunAt.x) * sunAt.z, s = 60. + blur * sunAt.z;
  float below = max(sunAt.y - ${n(FALLS)} * (wall.x - sunAt.x) - wall.y, 0.) / tall;
  float part = smoothstep(-s, s, x) - smoothstep(pane - s, pane + s, x)
    + smoothstep(next - s, next + s, x) - smoothstep(next + pane - s, next + pane + s, x);
  return sunTone * (part / (1. + below * below));
}

// All of it along a ray, and the light of the window by itself. \`bent\` is how a board
// slopes to the right: each of them shows that light a little further to one side.
vec3 mirrored(vec3 p, vec3 r, float rough, float bent, out vec3 window){
  float slow = max(-r.z, .05), far = max(p.z - corner.y, 0.) / slow;
  vec2 wall = p.xy + r.xy * far;
  // From so low, a dull mirror smears everything far more upright than across.
  float wide = far * rough;
  vec2 blur = vec2(wide * (.12 + r.y), wide * .75) + 6. + fine * distance(viewer, p);
  vec3 c = mix(panelTone, wallTone, eased((wall.y - railAt) / blur.y));
  vec2 at_ = p.xy + r.xy * max(p.z - boxTo[1].z, 0.) / slow;
  c = mix(c, boardTone, covers(at_, wall, boxFrom[1], boxTo[1], blur));
  at_ = p.xy + r.xy * max(p.z - boxTo[0].z, 0.) / slow;
  c = mix(c, woodTone, covers(at_, wall, boxFrom[0], boxTo[0], blur));
  // Most of what it smears comes down from above.
  vec3 spot = vec3(wall.x, wall.y + .5 * blur.y, corner.y), out_ = vec3(0, 0, 1);
  window = 5. * wallTone * streaks(wall + vec2(5. * bent * far, 0), 1.5 * wide + 1., blur.x);
  return c * (lamplit(spot, out_) + soft(spot, out_) + glowing(spot, out_));
}

// The same for a spot on the floor before both walls: of the one that the ray gets to first.
vec3 mirroredRoom(vec3 p, vec3 r, float rough, float bent, out vec3 window){
  vec2 to = vec2(p.z - corner.y, meets.x - p.x) / max(vec2(-r.z, r.x), 1e-4);
  if (to.x < to.y) return mirrored(p, r, rough, bent, window);
  // As the other wall is told, see \`fold\`.
  return mirrored(vec3(meets.x + p.z - corner.y, p.y, corner.y + meets.x - p.x), vec3(r.z, r.y, -r.x), rough, bent, window);
}

// How much a varnished surface mirrors that is seen at this angle: \`up\` is 1 from right
// above it, and 0 from as low as can be. It is less for one that is dull.
float mirrors(float up, float rough){
  vec4 a = rough * vec4(-1, -.0275, -.572, .022) + vec4(1, .0425, 1.04, -.04);
  float b = min(a.x * a.x, exp2(-9.28 * up)) * a.x + a.y;
  return .04 * (a.z - 1.04 * b) + 1.04 * b + a.w;
}
`
