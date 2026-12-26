import { SPAN } from './sections'
import { BEAD, FRAME, NOSE, RAIL, SKIRTING } from './wainscot'

const n = (value: number) => value.toFixed(3)

/** Where each row of the picture of its sections begins: rail, skirting, frame. */
export const ROWS = [
  { outline: RAIL, from: -100 },
  { outline: SKIRTING, from: 60 },
  { outline: FRAME, from: -52 },
]
/** Where the bead around a field begins, and where the flat of the field does. */
const OUTSIDE = n(FRAME[1][0])
const INSIDE = n(14)
/** Where the rail and the skirting end on the boards in between. */
const UNDER = n(RAIL[1][0])
const OVER = n(SKIRTING.at(-2)![0])
/** How long and how wide the picture of the brush strokes is, for a `k` of 1, and how
 * much of them is left under a few coats of good paint. */
const STROKES = [840, 210]
const LEFT = 0.05

/**
 * Satin paint on the panelling. From close it is lit as its shape is, and from further
 * away as `sections` says, which is even over every dot. The rail and each bead keep the
 * lamp off what is beside them.
 */
const satin = `
uniform vec3 colour, oakTone;
uniform highp sampler2DArray sections;
uniform sampler2D paint;
uniform vec4 field;    // The middle of one, half of how large its opening is.
uniform vec4 measure;  // From one field to the next, the top of the rail, the floor, how large it all is.

// How it looks from far away: which way it faces and how open it is, where a dot is so
// large. Across from the edge, and in which row.
vec4 section(float across, int row, float dot_){
  return textureLod(sections, vec3((across - from[row]) / ${SPAN}., .5, row), log2(max(dot_ * 4., 1.)));
}

// How much of the lamp comes over an edge that is so far off, and so much higher than the
// spot, if its light rises by \`steep\` on the way there.
float over(float far, float high, float steep, float dot_){
  return clamp((far * steep - high) / (LARGE * far + dot_) + .5, 0., 1.);
}

// How the brush left the paint: its slope along and across, and how thick it is.
vec3 brushed(vec2 p, float dot_){
  vec3 c = textureLod(paint, p / vec2(${n(STROKES[0])}, ${n(STROKES[1])}), log2(max(dot_ * ${n(512 / STROKES[1])}, 1.))).rgb;
  return vec3((c.rg * 255. - 128.) / 127. * ${n(LEFT)}, c.b - .502);
}

// The light that the oak of the floor throws back up, which is warm. It is a part of all
// the light of the room, so there is as much less of the rest.
const float REST = .72;
vec3 thrownUp(vec3 p, vec3 n){
  vec3 floor_ = vec3(p.x, corner.x, corner.y + 300.);
  return oakTone * lit(floor_, vec3(0, 1, 0), 1., 1.) * (.5 - .5 * n.y);
}
`

export const shader = `
const float from[3] = float[](${ROWS.map(({ from }) => n(from)).join(', ')});
${satin}
void main(){
  float k = measure.w, dot_ = fine * (viewer.z - at.z) / k;
  // Everything from here on is in the joiner's own measure.
  vec2 q = vec2(mod(at.x - field.x + .5 * measure.x, measure.x) - .5 * measure.x, at.y - field.y) / k;
  vec2 half_ = field.zw / k, inside = half_ - abs(q);
  float up = (at.y - measure.y) / k, low = (at.y - measure.z) / k, out_ = (at.z - corner.y) / k;

  // Seen from far away.
  vec4 far;
  vec3 n;
  if (up > ${n(RAIL[0][0])}) {
    far = section(up, 0, dot_);
    n = vec3(0, far.x, far.y);
  } else if (low < ${n(SKIRTING.at(-1)![0])}) {
    far = section(low, 1, dot_);
    n = vec3(0, far.x, far.y);
  } else {
    far = section(min(inside.x, inside.y), 2, dot_);
    float side = clamp((inside.y - inside.x) / dot_ + .5, 0., 1.);
    n = vec3(-sign(q) * vec2(side, 1. - side) * far.x, far.y);
  }
  // Around a field, the wood goes as the bead does. The uprights go from the skirting to
  // the rail, and the boards between two of them end there.
  bool upright = inside.x < min(inside.y, ${INSIDE});
  float joint = 0.;
  if (inside.y < ${OUTSIDE}) {
    upright = inside.x < 0. && up < ${UNDER} && low > ${OVER};
    if (up < ${UNDER} && low > ${OVER}) joint = clamp((1. + dot_ - 2. * abs(inside.x)) / (2. * dot_), 0., min(1., 1. / dot_));
  }
  float away = smoothstep(.45, 1.3, dot_);
  n = mix(normalize(facing), n, away);
  float even = length(n);
  vec3 strokes = brushed((upright ? at.yx : at.xy) / k, dot_);
  n = normalize(n / even - vec3(upright ? strokes.yx : strokes.xy, 0));
  float free = mix(open, far.z, away);

  // The lamp, past the bookcase and the board, and then past the wood itself.
  vec3 way = toLamp(at);
  float seen = shaded(at, way);
  vec2 bead = half_ + ${n(-BEAD[0])};
  vec2 beside = smoothstep(bead + dot_, bead - dot_, abs(q));
  float rise = way.z / max(way.y, .01), run = way.z / max(abs(way.x), .01);
  // From above: the nose of the rail, the bead over the field and that under it.
  float over_ = over(${n(NOSE[0])} - up, ${n(NOSE[1])} - out_, rise, dot_);
  if (up > ${n(NOSE[0])}) over_ = 1.;
  float a = q.y < bead.y ? over(bead.y - q.y, ${n(BEAD[1])} - out_, rise, dot_) : 1.;
  if (q.y < -bead.y) a = over(-bead.y - q.y, ${n(BEAD[1])} - out_, rise, dot_);
  over_ *= mix(1., a, beside.x);
  // From the side that the lamp is on: the beads of this field and of the one before.
  float x = q.x * -sign(way.x), past_ = x > bead.x ? x - bead.x : x > -bead.x ? x + bead.x : x + measure.x / k - bead.x;
  over_ *= mix(1., over(past_, ${n(BEAD[1])} - out_, run, dot_), beside.y);
  seen *= over_;

  // No two pieces of wood take the paint alike, and there is a hair between them.
  vec3 own = colour * (1. + .02 * strokes.z) * (upright ? 1.006 : .997) * (1. - .2 * joint);
  // In every groove light goes back and forth between the paint, and takes on its colour.
  vec3 back = free / (1. - own * (1. - free));
  vec3 lamp_ = lit(at, n, seen, 0.);
  vec3 c = own * (lamp_ + (lit(at, n, seen, REST * roomy(at)) - lamp_ + thrownUp(at, n)) * back);

  vec3 v = normalize(viewer - at);
  float rough = .4 - .12 * strokes.z + .5 * (1. - even), glance = pow(1. - clamp(dot(n, v), 0., 1.), 5.);
  c += around(reflect(-v, n), at, rough) * (.045 + .3 * glance) * free * mix(.35, 1., seen);
  result = shown(c);
}`
