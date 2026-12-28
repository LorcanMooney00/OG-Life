import { PITCH, STILE } from './wainscot'

/**
 * What the varnish of the floor mirrors: the two walls with all that is on them. There is no
 * second picture of the room for that. It is worked out where the mirrored ray meets the
 * wall, and as the varnish is dull, everything is the softer the further it is from there.
 */
export const varnish = `
const float PITCH = ${PITCH}., UPRIGHT = ${STILE / 2}., TURN = ${((2 * Math.PI) / PITCH).toFixed(6)};
uniform vec3 wallTone, woodTone, boardTone, panelTone; // The colours of what is there.
uniform vec3 caseFrom, caseTo; // The bookcase, in the measure of its own wall.
uniform vec3 polish; // How much stronger than it is one sees the panelling, the wall over it and
                     // the board in there, or it would hardly be told from the wood.
uniform vec3 image;  // What the lights on the bookcase add to it in there.
uniform float railAt;
uniform float inwards; // Which way the room goes on from the other wall: 1 is to the right.

// How much of a box one sees along a ray that is at \`a\` where its front is, and at \`b\`
// at the wall.
float covers(vec2 a, vec2 b, vec3 from, vec3 to, vec2 blur){
  vec4 in_ = eased(vec4(max(a.x, b.x) - from.x, to.x - min(a.x, b.x), max(a.y, b.y) - from.y, to.y - min(a.y, b.y)) / blur.xxyy);
  return in_.x * in_.y * in_.z * in_.w;
}
// The light of the window on the walls, drawn out into long streaks to the reader. They are
// always right under it, so they slide over the boards as one walks past.
vec3 streaks(vec3 spot, float tall, float blur){
  if (sunTone.r <= 0.) return vec3(0);
  float x = dot(sunAcross, vec4(spot, 1)), s = SOFT + blur * length(sunAcross.xz);
  float below = max(-dot(sunUp, vec4(spot, 1)), 0.) / (tall * length(sunUp.xyz));
  return sunTone * ((smoothstep(-s, s, x) - smoothstep(WINDOW.x - s, WINDOW.x + s, x)) / (1. + below * below));
}

// What a ray meets that gets to a wall so far across and up, from a spot which is so far
// before that wall.
vec3 wallThere(vec2 to, vec2 from, float out_, vec2 blur){
  // The uprights between the fields are lit, and further off all of it is one.
  float upright = .5 + .5 * cos((abs(to.x - meets.x) / laid.y - UPRIGHT) * TURN), kept = laid.y * PITCH / (laid.y * PITCH + 4. * blur.x);
  vec3 panels = panelTone * polish.x * (.7 + 1.3 * kept * kept * upright * upright);
  vec3 c = mix(panels, wallTone * polish.y, eased((to.y - railAt) / blur.y));
  // Where it is level with the front of the board.
  vec2 at_ = mix(to, from, clamp((boxTo[1].z - corner.y) / out_, 0., 1.));
  return mix(c, boardTone * polish.z, covers(at_, to, boxFrom[1], boxTo[1], blur));
}

// What a spot on the floor mirrors along r: the one of the two walls that the ray gets to
// first. \`bent\` is how a block slopes to either side: each of them shows the light of the window
// a little further to one side.
vec3 mirroredRoom(vec3 p, vec3 r, float rough, vec2 bent, out vec3 window){
  vec2 off = vec2(max(p.z - corner.y, 1.), max(abs(p.x - meets.x), 1.));
  vec2 slow = max(vec2(-r.z, -r.x * inwards), .05), long_ = off / slow;
  bool isOther = long_.y < long_.x;
  float far = min(long_.x, long_.y), wide = far * rough;
  // From so low, a dull mirror smears everything far more upright than across.
  vec2 blur = vec2(wide * (.12 + r.y), wide * .75) + 6. + fine * distance(viewer, p);
  vec3 spot = p + r * far, out_ = isOther ? vec3(inwards, 0, 0) : vec3(0, 0, 1);
  // Either wall is told as if both were one, see \`fold\`: so far from the corner of the room.
  vec2 to = isOther ? vec2(meets.x - inwards * (spot.z - corner.y), spot.y) : spot.xy;
  vec2 from = isOther ? vec2(meets.x - inwards * (p.z - corner.y), p.y) : p.xy;
  vec3 c = wallThere(to, from, isOther ? off.y : off.x, blur);
  // The bookcase hangs on the other wall, and stands so far out that a ray may meet it on the
  // way to this one too. So both ask for it in the measure of its own wall, where the ray is
  // level with its front and where it ends. Or it would be cut off at the corner of the room.
  float until = long_.y * (1. - clamp((caseTo.z - corner.y) / off.y, 0., 1.));
  vec2 front = vec2(meets.x - inwards * (p.z + r.z * until - corner.y), p.y + r.y * min(until, far));
  if (!isOther) to.x = max(meets.x, front.x);
  float case_ = covers(front, to, caseFrom, caseTo, blur);
  c = mix(c, woodTone, case_);
  // Most of what it smears comes down from above.
  spot.y += .5 * blur.y;
  vec3 aside = isOther ? vec3(0, 0, 5. * bent.y * far) : vec3(5. * bent.x * far, 0, 0);
  window = 1.2 * vec3(1, .8, .6) * streaks(spot + aside, 1.5 * wide + 1., blur.x);
  return c * (lamplit(spot, out_) + soft(spot, out_) + glowing(spot, out_)) + image * case_ * case_;
}
`
