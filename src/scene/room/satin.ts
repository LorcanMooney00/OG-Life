import { SPAN } from './sections'
import { BEAD, CORNICE, FRAME, NOSE, RAIL, SKIRTING, STILE } from './wainscot'

const n = (value: number) => value.toFixed(3)

/** Where each row of the picture of its sections begins: rail, skirting, frame, cornice. */
export const ROWS = [
  { outline: RAIL, from: -100 },
  { outline: SKIRTING, from: 60 },
  { outline: FRAME, from: -52 },
  { outline: CORNICE, from: -110 },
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
uniform float shining;  // How much of the lamp shines in it.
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
const float from[${ROWS.length}] = float[](${ROWS.map(({ from }) => n(from)).join(', ')});
${satin}
void main(){
  float k = measure.w;
  // Everything from here on is in the joiner's own measure.
  vec2 dot_ = dotOn(at) / k;
  vec2 q = vec2(mod(at.x - field.x + .5 * measure.x, measure.x) - .5 * measure.x, at.y - field.y) / k;
  vec2 half_ = field.zw / k;
  // There is no field before the first one, only the upright in the corner.
  float aside = abs(at.x - meets.x) / k;
  q.x = max(abs(q.x), half_.x + ${n(STILE)} - aside) * sign(q.x);
  vec2 inside = half_ - abs(q);
  float up = (at.y - measure.y) / k, low = (at.y - measure.z) / k, top = (at.y - meets.y) / k;

  vec4 wood;
  vec3 n;
  if (top > ${n(CORNICE[0][0] - 20)}) {
    // It is so light under a white ceiling that its hollow never gets dark.
    wood = section(top, 3, dot_.y) * vec4(.55, 1, .5, 1) + vec4(0, 0, .5, 0);
    n = vec3(0, wood.xy);
  } else if (up > ${n(RAIL[0][0])}) {
    wood = section(up, 0, dot_.y);
    n = vec3(0, wood.xy);
  } else if (low < ${n(SKIRTING.at(-1)![0])}) {
    wood = section(low, 1, dot_.y);
    n = vec3(0, wood.xy);
  } else {
    float side = clamp((inside.y - inside.x) / dot_.x + .5, 0., 1.);
    wood = section(min(inside.x, inside.y), 2, mix(dot_.y, dot_.x, side));
    n = vec3(-sign(q) * vec2(side, 1. - side) * wood.x, wood.y);
  }
  float free = wood.z, out_ = wood.w, even = length(n);
  // Around a field, the wood goes as the bead does. The uprights go from the skirting to
  // the rail, and the boards between two of them end there.
  bool upright = inside.x < min(inside.y, ${INSIDE});
  float joint = 0.;
  if (inside.y < ${OUTSIDE}) {
    upright = inside.x < 0. && up < ${UNDER} && low > ${OVER};
    if (up < ${UNDER} && low > ${OVER}) joint = clamp((1. + dot_.x - 2. * abs(inside.x)) / (2. * dot_.x), 0., min(1., 1. / dot_.x));
  }
  vec3 strokes = brushed((upright ? at.yx : at.xy) / k, max(dot_.x, dot_.y));
  n = normalize(n / even - vec3(upright ? strokes.yx : strokes.xy, 0));

  // The lamp, past the bookcase, and then past the wood itself.
  vec3 way = toLamp(at);
  float seen = shaded(at, way);
  vec2 bead = half_ + ${n(-BEAD[0])};
  vec2 beside = 1. - smoothstep(bead - dot_, bead + dot_, abs(q));
  float rise = way.z / max(way.y, .01), run = way.z / max(abs(way.x), .01);
  // From above: the nose of the rail, the bead over the field and that under it.
  float high = ${n(BEAD[1])} - out_, x = q.x * -sign(way.x);
  float over_ = over(${n(NOSE[0])} - up, ${n(NOSE[1])} - out_, rise, dot_.y);
  over_ *= mix(1., over(bead.y - q.y, high, rise, dot_.y) * over(-bead.y - q.y, high, rise, dot_.y), beside.x);
  // From the side that the lamp is on: the beads to the left and right of it.
  over_ *= mix(1., over(x + bead.x, high, run, dot_.x) * over(x - bead.x, high, run, dot_.x), beside.y);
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
  // What it mirrors is a room that is green all round, or dark paint would look dusty.
  vec3 mirrored = around(reflect(-v, n), at, rough) * vec3(.6, .88, .76);
  c += mirrored * (.028 + .24 * glance) * free * mix(.35, 1., seen);
  // In the evening the lamp shines along every edge that is turned to it, and the softer, the
  // more of the wood a dot has in it.
  if (shining > 0.) {
    float tight = .09 + .5 * (1. - even), turned = max(dot(n, normalize(way + v)), 0.);
    float wide = turned * turned * (tight - 1.) + 1., there = lampThere(at) * seen * free * max(dot(n, way), 0.);
    // All of the hollow under the ceiling is, so there it is less.
    there *= top > ${n(CORNICE[0][0] - 20)} ? .6 : 1.;
    c += lampTone * (shining * there * (.011 + .2 * glance) * tight / (wide * wide));
  }
  // Where the wood of the two walls meets, it is mitred.
  float off = aside * k - max(at.z - corner.y, 0.);
  result = shown(c * (1. - .3 * crease(abs(off), 1., fwidth(off))));
}`
