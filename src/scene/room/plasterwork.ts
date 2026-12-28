import type { Program } from '../program'
import type { Plan } from './plan'
import { CORNICE } from './wainscot'

// The ceiling as a plasterer would have cast it: square panels between ribs, with a moulding
// all around each of them. All sizes are for a `k` of 1, as in `wainscot`.

const n = (value: number) => value.toFixed(3)

/** A panel from one side of its opening to the other, and the ribs between two of them. */
export const OPENING = 900
export const RIB = 136
/** The first panels begin so far from the walls: beyond the cornice there is a flat border,
 * as wide as a rib looks beside it. */
export const BORDER = CORNICE.at(-1)![1] + 150

/** The moulding, from the edge of a rib inwards and up to the panel: a small step, a flat
 * fillet, a long wave (a cyma), another fillet, and another step. */
const STEP = { wide: 4, high: 9 }
const WAVE = { from: 13, wide: 30, high: 28 }
const SECOND = 48
const HIGH = 2 * STEP.high + WAVE.high
const WIDE = SECOND + STEP.wide
/** Between these spots of it, each so far in and so high up, it is as good as straight. A line
 * of sight is tried on them. */
const [LOW, UP] = [STEP.high, STEP.high + WAVE.high]
const wave = (part: number) => [
  WAVE.from + part * WAVE.wide,
  LOW + WAVE.high * part * part * (3 - 2 * part),
]
const SPOTS = [
  [STEP.wide, LOW],
  ...[0, 0.25, 0.5, 0.75, 1].map(wave),
  [SECOND, UP],
  [WIDE, HIGH],
]
const four = (which: 0 | 1, from: number) =>
  `vec4(${SPOTS.slice(from, from + 4)
    .map((spot) => n(spot[which]))
    .join(', ')})`

/** A thin bead in each panel: how far from its opening, half of how wide, and how high. */
const BEAD = { in: 118, half: 11, high: 7 }

/** Hands a shader what it needs to know of the room for that, besides the light. */
export const bindPlasterwork = (
  gl: WebGL2RenderingContext,
  at: Program['at'],
  { k }: Plan,
) => gl.uniform1f(at('cast_'), 1 / k)

export const plasterwork = `
uniform float cast_;  // One by how large it all is.

struct Plasterwork {
  // How fast the plaster goes up towards larger x, and towards larger z, so it faces
  // normalize(vec3(slope.x, -1., slope.y)). A rib hangs down, so next to it that is away from it.
  vec2 slope;
  float open;  // How open it is to the room: 1, or less in the inner corners of a moulding.
  float tone;  // How light it is, about 1.
};

// How far one sees on across there, for each unit up.
vec2 leanAt(vec3 p){ vec3 to = p - viewer; return to.xz / max(to.y, 1.); }
// How far a dot goes on the ceiling, along x and along z. It is long, as one sees all of it at a
// shallow angle.
vec2 dotUp(vec3 p){
  vec2 lean = leanAt(p);
  return fine * away(p) * sqrt(ahead.zx * ahead.zx + lean * lean + 1e-6);
}
// From the middle of the panel that a spot belongs to, in the plasterer's own measure. There
// is none before the first.
vec2 inPanel(vec3 p){
  vec2 q = (p.xz - vec2(meets.x, corner.y)) * vec2(-1, 1) * cast_ - ${n(BORDER - RIB / 2)};
  return (q - ${n(OPENING + RIB)} * (max(floor(q / ${n(OPENING + RIB)}), 0.) + .5)) * vec2(-1, 1);
}

// How far up the moulding is, and the bead, for two spots so far inside an opening.
vec2 risen(vec2 in_){
  vec2 wave = clamp((in_ - ${n(WAVE.from)}) / ${n(WAVE.wide)}, 0., 1.), bead = (in_ - ${n(BEAD.in)}) / ${n(BEAD.half)};
  bead = 1. - min(bead * bead, 1.);
  return ${n(STEP.high / STEP.wide)} * (clamp(in_, 0., ${n(STEP.wide)}) + clamp(in_ - ${n(SECOND)}, 0., ${n(STEP.wide)}))
    + ${n(WAVE.high)} * wave * wave * (3. - 2. * wave) - ${n(BEAD.high)} * bead * bead;
}

// The spot that is really seen where the line of sight gets to the ribs: from there it goes on up
// into the hollow between them, until it meets the moulding on one of its sides, or the panel.
// The last number is how much of the dot shows that, as some of it may still be the rib that one
// looks past.
vec4 metAt(vec3 p){
  vec2 c = inPanel(p), lean = leanAt(p), on = mix(vec2(-1), vec2(1), step(0., lean));
  lean = abs(lean);
  // How far it is past the edge behind it, and how far from the one ahead.
  vec2 past = ${n(OPENING / 2)} + on * c, left = ${n(OPENING / 2)} - on * c;
  vec2 shows = clamp(past / (1.3 * cast_ * dotUp(p)) + .5, 0., 1.);
  float part = min(shows.x, shows.y);
  if (part <= 0. || min(left.x, left.y) <= 0.) return vec4(p, 1);
  past = max(past, 0.);
  // The moulding on the side that one looks past goes behind the rib a little early. Where it
  // would only just show, single dots of it came out along that edge.
  vec2 gone = past + 24. * smoothstep(.7, 1.15, lean);

  // How far the line is from the moulding at each of its spots.
  const vec4 in1 = ${four(0, 0)}, in2 = ${four(0, 4)}, up1 = ${four(1, 0)}, up2 = ${four(1, 4)};
  vec4 off1 = min(min(gone.x + lean.x * up1, gone.y + lean.y * up1), min(left.x - lean.x * up1, left.y - lean.y * up1)) - in1;
  vec4 off2 = min(min(gone.x + lean.x * up2, gone.y + lean.y * up2), min(left.x - lean.x * up2, left.y - lean.y * up2)) - in2;
  vec4 had1 = vec4(min(min(gone.x, gone.y), min(left.x, left.y)), off1.xyz), had2 = vec4(off1.w, off2.xyz);
  // Where it would meet it between two of them. The first that it does meet is the one.
  vec4 met1 = mix(vec4(0, up1.xyz), up1, clamp(had1 / max(had1 - off1, .001), 0., 1.));
  vec4 met2 = mix(vec4(up1.w, up2.xyz), up2, clamp(had2 / max(had2 - off2, .001), 0., 1.));
  float up = off1.x < 0. ? met1.x : off1.y < 0. ? met1.y : off1.z < 0. ? met1.z : off1.w < 0. ? met1.w
    : off2.x < 0. ? met2.x : off2.y < 0. ? met2.y : off2.z < 0. ? met2.z : off2.w < 0. ? met2.w : ${n(HIGH)};

  // What went behind the rib early gives its place to the panel.
  past = min(gone + lean * up, max(past + lean * up, ${n(WIDE + 14)}));
  c = on * (past - ${n(OPENING / 2)}) - c;
  return vec4(p + vec3(c.x, up, c.y) / cast_, part);
}

// What the plaster is like at a spot of it.
Plasterwork plasterworkAt(vec3 p){
  vec2 c = inPanel(p), dot_ = dotUp(p) * cast_, lean = leanAt(p), in2_ = ${n(OPENING / 2)} - abs(c);
  // Two sides meet in a mitre.
  float side = clamp((in2_.x - in2_.y) / (dot_.x + dot_.y) + .5, 0., 1.);
  float in_ = min(in2_.x, in2_.y), wide = mix(dot_.x, dot_.y, side);
  // How fast one sees up along that side, if it is ahead.
  lean = max(lean * sign(c), 0.);
  float ahead_ = mix(lean.x, lean.y, side);
  // How much of the dot is no longer the rib.
  float hollow = clamp(in_ / wide * (in_ > 0. ? 1. + ${n(STEP.high / STEP.wide)} * ahead_ : 1.) + .5, 0., 1.);
  // From where to where on the moulding the dot goes: less far, the steeper that is on the way
  // there. Its slope is from one end to the other, so it goes over into the mean by itself where it
  // is small. A little of what is beside it is always in there, or the thin fillets would come
  // out as rows of dashes.
  const vec2 both = vec2(-1, 1);
  vec2 ends = both * .5 * wide / (1. + ahead_);
  vec2 steep = max((risen(in_ + ends) - risen(vec2(in_)).x) / ends, 0.);
  ends = max(in_ + both * max(.5 * wide / (1. + steep * ahead_), max(.27 * wide, .75)), vec2(0, 1.5));
  vec2 ups = risen(ends);
  float rise = (ups.y - ups.x) / (ends.y - ends.x);
  // The way that it faces is the mean of all in the dot. Such a mean is shorter than any of them,
  // and gets that much less light, or every edge and mitre would have a bright line along it.
  vec3 mean = mix(vec3(0, 0, 1), vec3(-sign(c) * vec2(1. - side, side) * rise, 1) * inversesqrt(1. + rise * rise), hollow);

  // Little of the room gets into the corner over each step, and to both sides of the bead.
  vec4 groove = (in_ - vec4(${n(STEP.wide)}, ${n(WIDE)}, ${n(BEAD.in - BEAD.half - 1)}, ${n(BEAD.in + BEAD.half + 1)})) / vec4(6, 14, 5, 5);
  float shut = dot(1. / (1. + groove * groove), vec4(.42, .46, .16, .16)) * min(8. / wide, 1.) * hollow;
  return Plasterwork(mean.xy / mean.z, (1. - shut) * (.4 + .6 * length(mean)), 1. - .06 * shut);
}

// How much of a light comes in between the ribs to a spot in a hollow. On its way down to that the
// light has to pass the edge of a rib, and the further it still is from there, the softer
// is the shadow.
float between(vec3 p, vec3 way){
  float up = max(p.y - meets.y, 0.) * cast_;
  vec2 lean = way.xz / max(-way.y, .3), dot_ = dotUp(p) * cast_;
  vec2 in_ = ${n(OPENING / 2)} - abs(inPanel(p) + lean * up);
  vec2 lit = smoothstep(-.5, .5, in_ / (.3 * up * length(lean) + dot_ + 2.));
  return mix(1., lit.x * lit.y, min(up / 6., 1.));
}

// What it is like where only that part of a dot shows it, and the rest is a rib.
Plasterwork pastRib(Plasterwork is, float part){
  if (part >= 1.) return is;
  vec3 mean = mix(vec3(0, 0, 1), vec3(is.slope, 1) * inversesqrt(1. + dot(is.slope, is.slope)), part);
  return Plasterwork(mean.xy / mean.z, mix(1., is.open, part) * (.4 + .6 * length(mean)), mix(1., is.tone, part));
}
`
