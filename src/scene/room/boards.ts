import { tone } from './paint'

/** The wood on its own. On the screen it is lighter, as its varnish mirrors the wall. */
export const OAK = tone('#ad8453', '#5f4934')

// How the boards of the floor are laid. They run from the wall to the reader. All sizes
// are for a `k` of 1, as in `Plan`.

/** How wide a board is. In the picture of them eight lie side by side, two to a row. */
export const BOARD = 131.25
export const ROWS = 8
/** How long the picture is, along the boards. */
export const LONG = 2900
/** How much further along the picture each row begins than the one before. With this the
 * ends of two boards beside each other never come close, and nothing is seen twice. */
export const STEP = 0.082
/** The gap between two boards, which is drawn here, as thin as it is, and how much of the
 * edges in the picture is left out for that. */
const GAP = 1.5
const EDGE = 0.022
/** The mean colour of the picture, as light. */
const MEAN = [0.5184, 0.3397, 0.1938]

const n = (value: number) => value.toFixed(5)
const vec = (values: number[]) => `vec3(${values.map(n).join(', ')})`

export const boards = `
uniform sampler2D oak, wear;
uniform vec2 laid; // Where a gap between two of them is, and how large it all is.

struct Boards {
  vec3 tone;   // Their colour, for a mean of 1.
  float whole; // 1 on a board, and less in the gap between two.
  float bent;  // How they slope to the right.
  float dull;  // How dull the varnish has become, for a mean of 0.
};

// Those next to the reader are as if out of focus, with less of their grain and their
// joints: \`quiet\` goes from 0 to 1.
Boards boardsAt(vec3 p, float quiet){
  // How far a dot goes on the floor, across the picture and down, along the boards and to
  // their side.
  float far = away(p), dot_ = fine * far;
  float slant = dot_ / max(viewer.y - p.y, 1.);
  vec2 size = vec2(${n(1 / LONG)}, ${n(1 / BOARD)}) / laid.y;
  vec2 st = vec2(p.z - corner.y, p.x - laid.x) * size;
  float row = floor(st.y), across = st.y - row;
  // Every other eight rows are the same boards in a mirror.
  float side = mod(row, ${n(2 * ROWS)}) < ${n(ROWS)} ? 1. : -1.;
  float on = clamp(side < 0. ? 1. - across : across, ${n(EDGE)}, ${n(1 - EDGE)});
  size *= vec2(1, side * ${n(1 / ROWS)}) * (1. + 1.8 * quiet);
  vec2 right = vec2(ahead.x, -ahead.z) * dot_ * size, down = (p - viewer).zx * slant * size;
  st = vec2(st.x + row * ${n(STEP)}, (mod(row, ${n(ROWS)}) + on) * ${n(1 / ROWS)});
  vec3 c = mix(linear(textureGrad(oak, st, right, down).rgb) / ${vec(MEAN)}, vec3(1), .4 * quiet);
  float bent = (textureGrad(wear, st, right, down).r * 255. - 128.) / 127. * .12 * side;
  float dull = texture(wear, p.xz / (2310. * laid.y)).g - .502;
  // The gap is as wide as it is, or fades where a dot is wider than that. It goes over into
  // the next dot a little, or its line would be a row of dashes.
  float off = min(across, 1. - across) * ${n(BOARD)};
  float wide = length(vec2(dot_ * ahead.z, (p.x - viewer.x) * slant)) * (1.5 + 1.3 * quiet) / laid.y;
  float gap = clamp((${n(GAP)} + wide - 2. * off) / (2. * wide), 0., min(1., ${n(GAP)} / wide));
  float whole = (1. - .7 * gap * (1. - .3 * quiet)) * (1. - .16 * exp(-off / 2.5) * min(1., 5. / wide));
  return Boards(c * whole, whole, bent, dull);
}
`
