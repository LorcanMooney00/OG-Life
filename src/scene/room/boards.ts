import { tone } from './paint'

/** How the boards of the floor are laid. They run from the wall to the reader. All sizes
 * are for a `k` of 1, as in `Plan`. */

export const OAK = tone('#a98157', '#664829')

/** How wide a board is. In the picture of them eight lie side by side, two to a row. */
export const BOARD = 132
const ROWS = 8
/** How long the picture is, along the boards. */
const LONG = 3170
/** How much further along the picture each row begins than the one before. With this the
 * ends of two boards beside each other never come close, and nothing is seen twice. */
export const STEP = 0.5455
/** The gap between two boards, which is drawn here, as thin as it is, and how much of the
 * edges in the picture is left out for that. */
const GAP = 1.5
const EDGE = 0.022
/** The mean colour of the picture, in linear light. */
const MEAN = [0.279, 0.133, 0.0525]
/** How much is left of the grain in it, which is to be calm: for red, green and blue. */
const GRAIN = [0.82, 0.76, 0.62]

const n = (value: number) => value.toFixed(5)
const vec = (values: number[]) => `vec3(${values.map(n).join(', ')})`

export const boards = `
uniform sampler2D oak, wear;
uniform vec2 laid; // Where a gap between two of them is, and how large it all is.

struct Boards {
  vec3 tone;   // Their colour, for a mean of 1.
  float whole; // 1 on a board, and 0 in the gap between two.
  float bent;  // How they slope across.
  float dull;  // How dull the varnish has become, for a mean of 0.
};

Boards boardsAt(vec3 p){
  // How far a dot goes on the floor, to the side and into the room. The reader never turns.
  float far = viewer.z - p.z, dot_ = fine * far;
  float slant = dot_ / max(viewer.y - p.y, 1.);
  vec2 size = vec2(${n(1 / LONG)}, ${n(1 / (BOARD * ROWS))}) / laid.y;
  vec2 st = vec2(p.z - corner.y, p.x - laid.x) * size;
  vec2 right = vec2(0, dot_) * size, down = vec2(-far, p.x - viewer.x) * slant * size;
  float row = floor(st.y * ${n(ROWS)}), across = st.y * ${n(ROWS)} - row;
  st.x += row * ${n(STEP)};
  vec2 on = vec2(st.x, (row + clamp(across, ${n(EDGE)}, ${n(1 - EDGE)})) / ${n(ROWS)});
  vec3 c = linear(textureGrad(oak, on, right, down).rgb) / ${vec(MEAN)};
  float bent = (textureGrad(wear, st, right, down).r * 255. - 128.) / 127. * .12;
  float dull = texture(wear, p.xz / (2310. * laid.y)).g - .502;
  // The gap is as wide as it is, or fades where a dot is wider than that.
  float off = min(across, 1. - across) * ${n(BOARD)};
  float wide = length(vec2(dot_, (p.x - viewer.x) * slant)) / laid.y;
  float gap = clamp((${n(GAP)} + wide - 2. * off) / (2. * wide), 0., min(1., ${n(GAP)} / wide));
  float whole = (1. - .7 * gap) * (1. - .16 * exp(-off / 2.5) * min(1., 5. / wide));
  return Boards(pow(max(c, .001), ${vec(GRAIN)}) * whole, whole, bent, dull);
}
`
