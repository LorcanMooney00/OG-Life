import type { Program } from '../program'
import { lookIn } from './looks'
import type { Block, Plan } from './plan'

/** The frame of the board goes a little further out than the board, and stands before
 * it. Its corners are round, and nothing of the shade in this box may show outside them.
 * The nose of its ledge stands out further, and hangs lower: from where to where, and how
 * far. */
const FRAME = { out: 5, before: 7.5 }
const LEDGE = { from: 5, to: 17, before: 54 }
/** How large the lamp is for its distance, which is how soft shadows get. */
export const SOFTNESS = 0.21
/** How far up the wall and out on the floor their corner is in the shade. */
const CORNER = 38

/** Hands a shader what stands before the wall, and where wall and floor meet. */
export function bindShade(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const { bookcase, board, wall, floor, k } = plan
  const { left, right, top, foot, front } = board
  const across = { left: left - FRAME.out, right: right + FRAME.out }
  const boxes: Block[] = [
    bookcase,
    {
      ...{ ...across, top: top + FRAME.out, foot: foot - FRAME.out },
      front: front + FRAME.before,
    },
    {
      ...{ ...across, top: foot - LEDGE.from, foot: foot - LEDGE.to },
      front: front + LEDGE.before,
    },
  ]
  const from = boxes.flatMap(({ left, foot }) => [left, foot, wall])
  const to = boxes.flatMap(({ right, top, front }) => [right, top, front])
  gl.uniform3fv(at('boxFrom'), from)
  gl.uniform3fv(at('boxTo'), to)
  gl.uniform4f(at('corner'), floor, wall, CORNER * k, lookIn(plan).shut)
}

/**
 * What keeps the light off a spot: the bookcase and the board, which stand out from the
 * wall as plain boxes. Each has its shadow from the lamp, and beside and under it a soft
 * shade where less of the room is in sight. Both are worked out in one go, so there are
 * no steps in them.
 */
export const shade = `
uniform vec3 boxFrom[3], boxTo[3]; // The bookcase, the board, and the ledge under that.
// Where floor and wall are, how far the shade in between reaches, and how strong that is
// which the boxes have under them.
uniform vec4 corner;
uniform float fine;  // The size of a dot, for each unit that it is away.
const float LARGE = ${SOFTNESS};

// From 0 at -1 to 1 at 1, and so smooth that the eye finds neither end.
vec4 eased(vec4 x){ x = clamp(x, -1., 1.); return .5 + x * (.9375 - x * x * (.625 - .1875 * x * x)); }
float eased(float x){ return eased(vec4(x)).x; }

// How much of the lamp one sees from there, past a box on the wall. Its shadow is the
// outline of the box, that of its front, and all that is between the two.
float past(vec3 p, vec3 way, vec3 from, vec3 to){
  float deep = to.z - p.z;
  if (deep <= .5) return 1.;
  vec2 lean = way.xy / way.z, size = .5 * (to.xy - from.xy), q = p.xy - .5 * (from.xy + to.xy);
  float least = max(.8, fine * (viewer.z - p.z));
  // How far inside each side: right, top, left and foot. Within the outline all is dark,
  // and beside it the front of the box is in the way, as soft as that is far off.
  vec4 inside = vec4(size - q, size + q);
  vec4 side = max((inside + deep * vec4(-lean, lean)) / (LARGE * deep + least), step(0., inside) * 2. - 1.);
  // Most of what is there is nowhere near it.
  if (min(min(side.x, side.y), min(side.z, side.w)) <= -1.) return 1.;
  side = eased(side);
  // The two corners in between cast a slanting edge, which begins sharp at the wall.
  float steep = max(length(lean), .001);
  vec2 aside = vec2(-lean.y, lean.x) / steep;
  float off = dot(q, aside);
  vec2 to_ = size * sign(aside) * (off < 0. ? -1. : 1.) - q;
  float far = clamp(dot(to_, lean) / (steep * steep), 0., deep);
  float edge = eased((dot(size, abs(aside)) - abs(off)) / (LARGE * far + least));
  return 1. - side.x * side.y * side.z * side.w * edge;
}
// The same past the bookcase, which is the only thing whose shadow goes far.
float shaded(vec3 p, vec3 way){ return past(p, way, boxFrom[0], boxTo[0]); }
// And past the board and its ledge, for the wall right behind them.
float pastBoard(vec3 p, vec3 way){
  float seen = past(p, way, boxFrom[1], boxTo[1]);
  // Only the wall right under the ledge is ever in its shadow.
  if (p.y < boxTo[2].y && p.y > boxFrom[2].y - 1.5 * (boxTo[2].z - p.z)) seen *= past(p, way, boxFrom[2], boxTo[2]);
  return seen;
}
// The same under the edge of anything long that goes across, such as a rail: so far under
// that, and as far as it stands out from there.
float under(float down, float deep, vec3 p, vec3 way){
  float least = max(.8, fine * (viewer.z - p.z));
  return 1. - eased((deep * way.y / way.z - down) / (LARGE * deep + least)) * step(0., down);
}

// How much of what comes from above a box leaves to a spot. It takes all of it right under
// itself, half of it right beside itself, and nothing from what is higher.
float leaves(vec3 p, vec3 from, vec3 to){
  float deep = max(to.z - p.z, 0.) * .8;
  vec4 far = vec4(to.xy - p.xy, p.x - from.x, from.y - p.y);
  far.yw = max(far.yw, 0.);
  vec4 part = far * inversesqrt(far * far + deep * deep + .25);
  // A little always finds its way in from the walls and the wood.
  return max(1. - corner.w * .5 * (part.x + part.z) * (part.y - part.w) * step(.5, deep), .1);
}
// The same for the board. Its ledge is hollow below, so what that takes was measured: as much
// as a thin plate would which is so far down and stands out so far.
float boardLeaves(vec3 p){
  float open = leaves(p, boxFrom[1], boxTo[1]), down = boxFrom[1].y - 20. - p.y;
  if (down <= 0.) return open;
  float in_ = min(p.x - boxFrom[1].x, boxTo[1].x - p.x);
  float hidden = (1. - down * inversesqrt(down * down + 784.)) * (.5 + .5 * in_ * inversesqrt(in_ * in_ + down * down));
  return min(open, max(1. - corner.w * hidden, .1));
}
// How much gets into the corner between floor and wall.
float nook(vec3 p){
  float far = max(max(p.y - corner.x, p.z - corner.y), 0.);
  return .5 + .5 * far * inversesqrt(far * far + corner.z * corner.z);
}
// How open a spot on the wall or the floor is to the soft light of the room, and to what the
// floor throws back. That comes from below, so it is all that is left under the bookcase.
// The board is thin, and hangs too high to matter to anything but the wall behind it.
vec2 roomy(vec3 p){ return nook(p) * vec2(leaves(p, boxFrom[0], boxTo[0]), 1); }

// Whether a spot is so close to the board that it is in any shade of that, which falls to
// both sides of it and down.
bool byBoard(vec3 p){
  float aside = max(boxFrom[1].x - p.x, p.x - boxTo[1].x);
  return p.y < boxTo[1].y && max(aside, boxFrom[1].y - p.y) < 170.;
}
`
