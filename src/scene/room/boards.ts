import { tone } from './paint'
import { BLOCK, TIMES, parquet } from './parquet'

/** The wood on its own. On the screen it is lighter, as its varnish mirrors the wall. */
export const OAK = tone('#9b6835', '#7c5a33')

// The picture of the oak: eight rows of boards, two to a row. A block is cut from one of
// them. All sizes are for a `k` of 1, as in `Plan`.

/** How wide a board in the picture is. The still pictures of the floor still go by it. */
export const BOARD = 131.25
/** How long the picture is, along the boards. */
const LONG = 2900
/** Where the two boards of each row begin, for a length of 1. */
export const BEGINS = [
  [0.0049, 0.4209],
  [0.2295, 0.667],
  [0.5098, 0.9141],
  [0.3154, 0.7197],
  [0.5244, 0.9775],
  [0.2119, 0.8232],
  [0.0928, 0.5801],
  [0.2676, 0.7441],
]
/** What a block takes of that length, and what is left out at the ends of a board. */
export const CUT = (BLOCK * TIMES) / LONG
const END = 0.012
/** What is left out at its sides, where the picture has a joint of its own. */
const SIDE = 0.05

/** For each board, where the first block that fits begins, and how much further the last one
 * does. */
export const PIECES = BEGINS.flatMap(([a, b]) => [
  [a + END, b - a - CUT - 2 * END],
  [b + END, a + 1 - b - CUT - 2 * END],
])

/** The joint between two blocks, which is drawn here, as thin as it is, and how far their
 * edges are rounded. */
const GAP = 1.6
const ROUND = 3.5
/** The mean colour of the picture, as light. */
const MEAN = [0.5184, 0.3397, 0.1938]

const n = (value: number) => value.toFixed(5)
const vec = (values: number[]) =>
  `vec${values.length}(${values.map(n).join(', ')})`

export const boards = `
uniform sampler2D oak, wear;
uniform vec2 laid; // Where the other wall is, and how large it all is.
const vec2 pieces[${PIECES.length}] = vec2[](${PIECES.map(vec).join(', ')});
${parquet}
struct Boards {
  vec3 tone;   // Their colour, for a mean of 1.
  float whole; // 1 on a block, and less in the joint between two.
  vec2 bent;   // How they slope to the right and towards the reader.
  float dull;  // How dull the varnish has become, for a mean of 0.
};

// Four more numbers of the same kind.
vec4 others(vec4 own){ return fract(own.yzwx * 57.31); }

// How dark a block is, and how warm, for whoever looks that way. Wood is lighter across its
// grain, so the two ways that the blocks lie are never quite the same.
vec3 stained(vec3 block, vec4 own, vec2 to){
  float warm = .12 * (others(own).x - .5), with = block.z > .5 ? to.x : to.y;
  float light_ = (.79 + .42 * own.z) * (1.02 + .06 * block.z - .1 * with * with);
  return light_ * vec3(1. + warm, 1, 1. - 1.5 * warm);
}

// Those next to the reader are as if a little out of focus: \`quiet\` goes from 0 to 1.
Boards boardsAt(vec3 p, float quiet){
  // Everything here is in blocks' widths, away from either wall. First how far a dot goes on
  // the floor, across the picture and down.
  float dot_ = fine * away(p), size = ${n(1 / BLOCK)} / laid.y;
  vec2 right = vec2(-ahead.z, ahead.x) * dot_ * size;
  vec2 down = (p - viewer).xz * dot_ / max(viewer.y - p.y, 1.) * size;
  vec2 q = (p.xz - vec2(laid.x, corner.y)) * size;
  vec3 block = herringbone(q);
  bool lies = block.z > .5;
  vec2 on = q - block.xy, whole_ = lies ? vec2(${TIMES}, 1) : vec2(1, ${TIMES});
  vec4 own = chance(block.xy), more = others(own);

  // Its piece of the picture, which may lie either way round.
  vec2 way = vec2(own.w < .5 ? 1. : -1., more.w < .5 ? 1. : -1.);
  vec2 cut = (lies ? on : on.yx) * vec2(${n(1 / TIMES)}, 1) - .5;
  int which = min(int(own.x * ${PIECES.length}.), ${PIECES.length - 1});
  vec2 scale = way * ${vec([CUT, (1 - 2 * SIDE) / 8])};
  vec2 st = vec2(pieces[which].x + own.y * pieces[which].y + ${n(CUT / 2)}, (float(which / 2) + .5) * .125) + cut * scale;
  scale *= vec2(${n(1 / TIMES)}, 1) * (1. + .6 * quiet);
  vec3 c = linear(textureGrad(oak, st, (lies ? right : right.yx) * scale, (lies ? down : down.yx) * scale).rgb) / ${vec(MEAN)};
  // Stain goes deeper into the dark of the grain. No two blocks took on as much of it.
  c = mix(c * mix(vec3(1), c, .7), vec3(1), .15 * quiet);

  // How far it is to the nearest edge on either way, and how much of that is in a dot. The
  // joint is as wide as it is, or fades where a dot is wider than that. It goes over into
  // the next dot a little, or its line would be a row of dashes.
  vec2 off = min(on, whole_ - on) * ${n(BLOCK)}, dots = sqrt(right * right + down * down + 1e-8) * ${n(BLOCK)};
  vec2 wide = dots * (1.5 + .5 * quiet), side = sign(on - whole_ * .5);
  vec2 joint = clamp((${n(GAP)} + wide - 2. * off) / (2. * wide), vec2(0), min(vec2(1), ${n(GAP)} / wide));
  vec2 near = exp(-off / ${n(ROUND)}) * min(vec2(1), ${n(ROUND)} / wide);
  float whole = (1. - .75 * max(joint.x, joint.y)) * (1. - .2 * max(near.x, near.y));

  // A dot on the edge has some of the next block in it, and no grain, or that would be a row
  // of steps.
  vec2 to = (viewer - p).xz, shares = clamp(.5 - off / (1.3 * dots), 0., .5);
  to /= max(length(to), 1.);
  vec2 over_ = shares.x > shares.y ? vec2(side.x, 0) : vec2(0, side.y);
  float share = max(shares.x, shares.y);
  vec3 tone = stained(block, own, to);
  if (share > 0.) {
    vec3 next = herringbone(q + over_ * (off / ${n(BLOCK)} + .02));
    tone = mix(tone, stained(next, chance(next.xy), to), share);
  }
  c = mix(c, vec3(1), 2. * share) * tone;

  // Each lies a hair askew, is a little hollow, and falls off to its edges.
  vec2 bent = (more.yz - .5) * .02 + (lies ? vec2(0, cut.y) : vec2(cut.y, 0)) * .016;
  vec2 falls = -.22 * near * side * (1. - 2. * shares);
  c *= 1. - clamp(dot(falls, to) * 1.6, -.35, .35);
  // Where the varnish has gone dull, the wood has got a little dust.
  float dull = texture(wear, p.xz / (2310. * laid.y)).g - .502;
  c *= 1. - .3 * dull;
  return Boards(c * whole, whole, bent + falls, dull + .1 * (more.x - .5));
}
`
