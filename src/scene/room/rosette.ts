import { BORDER, OPENING, RIB } from './plasterwork'

const n = (value: number) => value.toFixed(3)

/** How far its eight petals reach from the middle, and how low they hang, and the same for the
 * button in there. */
const PETALS = { reach: 52, high: 15 }
const BUTTON = { reach: 17, high: 13 }
/** The shade around it ends so far from its petals. */
const AROUND = 14

/** What there is on the ceiling besides `plasterwork`, which has to come before it: a rosette
 * where two ribs cross, and what the hand of the plasterer left. Neither has any shadow, so
 * it is only asked about once for every dot. */
export const rosette = `
uniform sampler2D plaster;

// How far a rosette hangs down, so far from its middle, and with so much of its petals.
float hangs(vec2 off, float petals){
  float far2 = dot(off, off) + .01, far = sqrt(far2);
  // Eight times round: the cosine of twice an angle, three times over.
  float turn = 2. * off.x * off.x / far2 - 1.;
  turn = 2. * turn * turn - 1.;
  turn = 2. * turn * turn - 1.;
  // The furrows between the petals are lost under the button.
  turn *= min(far2 / 700., 1.) * petals;
  float part = min(far / (${n(PETALS.reach)} * (.9 + .1 * turn)), 1.), button = 1. - min(far2 / ${n(BUTTON.reach ** 2)}, 1.);
  part *= 3.5 * (1. - part * part) * (1. - part * part);
  return ${n(PETALS.high)} * part * (.76 + .24 * turn) + ${n(BUTTON.high)} * button * button;
}
void addRosette(vec3 p, inout Plasterwork is){
  vec2 c = inPanel(p), off = abs(c) - ${n((OPENING + RIB) / 2)};
  // There is none on the border, where no ribs cross.
  vec2 in_ = vec2(meets.x - p.x, p.z - corner.y) * cast_;
  if (dot(off, off) > ${n((PETALS.reach + AROUND) ** 2)} || min(in_.x, in_.y) < ${n(BORDER)}) return;
  // From one side of a dot and what is next to it to the other, so it goes over into its mean.
  vec2 dot_ = dotUp(p) * cast_, wide = max(2.2 * dot_, 2.);
  off += .3 * wide;
  float petals = 1. - smoothstep(1.5, 8., max(dot_.x, dot_.y)), here = hangs(off, petals);
  is.slope += (vec2(hangs(off - vec2(wide.x, 0), petals), hangs(off - vec2(0, wide.y), petals)) - here) / wide * sign(c);
  float beyond = length(off - .3 * wide) - ${n(PETALS.reach)}, edge = beyond / 8.;
  is.open *= 1. - .18 / (1. + edge * edge) * (1. - smoothstep(4., ${n(AROUND)}, beyond));
}

// The hand that floated it: how much it tilts there, and how light it is, both hardly at all. It
// is turned, so that it goes along with no rib.
vec3 uneven(vec3 p){
  vec2 q = (p.xz - vec2(meets.x, corner.y)) * cast_;
  vec3 hand = texture(plaster, vec2(dot(q, vec2(.83, -.56)), dot(q, vec2(.56, .83))) / 1240.).rgb * 2. - 1.004;
  return vec3(.035 * hand.xy, 1. + .05 * hand.z);
}
`
