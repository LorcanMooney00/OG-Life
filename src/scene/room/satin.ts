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
const LEFT = 0.09

/**
 * Satin paint on the panelling. It is lit as `sections` says, which is even over every
 * dot, as the lines of its mouldings are thinner than one from most places. The rail and
 * each bead keep the lamp off what is beside them.
 */
const satin = `
uniform vec3 colour;
uniform highp sampler2DArray sections;
uniform sampler2D paint;
uniform vec4 field;    // The middle of one, half of how large its opening is.
uniform vec4 measure;  // From one field to the next, the top of the rail, the floor, how large it all is.

// Which way a moulding faces, how open it is and how far out, where a dot is so large.
// Across from the edge, and in which row.
vec4 section(float across, int row, float dot_){
  return textureLod(sections, vec3((across - from[row]) / ${SPAN}., .5, row), log2(max(dot_ * 4., 1.)));
}

// How much of the lamp comes over an edge that is so far off, and so much higher than the
// spot, if its light rises by \`steep\` on the way there. The edge does not shade itself,
// nor what is before it, where \`far\` is less than 0. Without that single dots flash
// along it while the reader walks.
float over(float far, float high, float steep, float dot_){
  float shade = clamp((high - far * steep) / (LARGE * max(far, 0.) + dot_) + .5, 0., 1.);
  return 1. - shade * clamp(far / (2. * dot_), 0., 1.);
}

// How the brush left the paint: its slope along and across, and how thick it is.
vec3 brushed(vec2 p, float dot_){
  vec3 c = textureLod(paint, p / vec2(${n(STROKES[0])}, ${n(STROKES[1])}), log2(max(dot_ * ${n(512 / STROKES[1])}, 1.))).rgb;
  return vec3((c.rg * 255. - 128.) / 127. * ${n(LEFT)}, c.b - .502);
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
  float up = (at.y - measure.y) / k, low = (at.y - measure.z) / k;

  vec4 wood;
  vec3 n;
  if (up > ${n(RAIL[0][0])}) {
    wood = section(up, 0, dot_);
    n = vec3(0, wood.xy);
  } else if (low < ${n(SKIRTING.at(-1)![0])}) {
    wood = section(low, 1, dot_);
    n = vec3(0, wood.xy);
  } else {
    wood = section(min(inside.x, inside.y), 2, dot_);
    float side = clamp((inside.y - inside.x) / dot_ + .5, 0., 1.);
    n = vec3(-sign(q) * vec2(side, 1. - side) * wood.x, wood.y);
  }
  float free = wood.z, out_ = wood.w, even = length(n);
  // Around a field, the wood goes as the bead does. The uprights go from the skirting to
  // the rail, and the boards between two of them end there.
  bool upright = inside.x < min(inside.y, ${INSIDE});
  float joint = 0.;
  if (inside.y < ${OUTSIDE}) {
    upright = inside.x < 0. && up < ${UNDER} && low > ${OVER};
    if (up < ${UNDER} && low > ${OVER}) joint = clamp((1. + dot_ - 2. * abs(inside.x)) / (2. * dot_), 0., min(1., 1. / dot_));
  }
  vec3 strokes = brushed((upright ? at.yx : at.xy) / k, dot_);
  n = normalize(n / even - vec3(upright ? strokes.yx : strokes.xy, 0));

  // The lamp, past the bookcase, and then past the wood itself.
  vec3 way = toLamp(at);
  float seen = shaded(at, way);
  vec2 bead = half_ + ${n(-BEAD[0])};
  vec2 beside = 1. - smoothstep(bead - dot_, bead + dot_, abs(q));
  float rise = way.z / max(way.y, .01), run = way.z / max(abs(way.x), .01);
  // From above: the nose of the rail, the bead over the field and that under it.
  float high = ${n(BEAD[1])} - out_, x = q.x * -sign(way.x);
  float over_ = over(${n(NOSE[0])} - up, ${n(NOSE[1])} - out_, rise, dot_);
  over_ *= mix(1., over(bead.y - q.y, high, rise, dot_) * over(-bead.y - q.y, high, rise, dot_), beside.x);
  // From the side that the lamp is on: the beads to the left and right of it.
  over_ *= mix(1., over(x + bead.x, high, run, dot_) * over(x - bead.x, high, run, dot_), beside.y);
  seen *= over_;

  // No two pieces of wood take the paint alike, and there is a hair between them.
  vec3 own = colour * (1. + .02 * strokes.z) * (upright ? 1.006 : .997) * (1. - .2 * joint);
  // In every groove light goes back and forth between the paint, and takes on its colour.
  vec3 back = free / (1. - own * (1. - free));
  // The bookcase hides what is above. A spot that faces down never saw that, but the room
  // in front of it, of which there is as much under the bookcase as anywhere. And what it
  // doesn't see of the floor is the paint next to it, which faces the room.
  vec2 sees = roomy(at);
  sees.x = mix(sees.x, sees.y, clamp(-1.6 * n.y, 0., 1.));
  vec3 faces = vec3(n.x, max(n.y, n.y * free), n.z);
  vec3 c = own * (lamplit(at, n) * seen + glowing(at, n) + soft(at, faces, sees) * back);

  vec3 v = normalize(viewer - at);
  float rough = .4 - .12 * strokes.z + .5 * (1. - even), glance = pow(1. - clamp(dot(n, v), 0., 1.), 5.);
  c += around(reflect(-v, n), at, rough) * (.045 + .3 * glance) * free * mix(.35, 1., seen);
  result = shown(c);
}`
