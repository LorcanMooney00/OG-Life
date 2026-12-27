import type { Program } from '../program'
import type { Side } from './fold'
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

/** Hands a shader what stands before the wall, and where that ends. */
export function bindShade(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
  side: Side,
) {
  const { bookcase, board, wall, corner, floor, ceiling, k } = plan
  const { left, right, top, foot, front } = board
  const across = { left: left - FRAME.out, right: right + FRAME.out }
  const boxes: Block[] = [
    // It hangs on the other wall, and is no box before this one.
    side === 'board' ? { ...bookcase, front: wall } : bookcase,
    {
      ...{ ...across, top: top + FRAME.out, foot: foot - FRAME.out },
      front: front + FRAME.before,
    },
    {
      ...{ ...across, top: foot - LEDGE.from, foot: foot - LEDGE.to },
      front: front + LEDGE.before,
    },
  ]
  // One by one, as a shader that only looks at the first has no room for all three, and a
  // device may then refuse the lot.
  boxes.forEach(({ left, right, top, foot, front }, i) => {
    gl.uniform3f(at(`boxFrom[${i}]`), left, foot, wall)
    gl.uniform3f(at(`boxTo[${i}]`), right, top, front)
  })
  gl.uniform4f(at('corner'), floor, wall, CORNER * k, lookIn(plan).shut)
  gl.uniform2f(at('meets'), corner, ceiling)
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
uniform vec2 meets;  // How far across the other wall is, and how far up the ceiling.
uniform float fine;  // The size of a dot, for each unit that it is away.
const float LARGE = ${SOFTNESS};

// From 0 at -1 to 1 at 1, and so smooth that the eye finds neither end.
vec4 eased(vec4 x){ x = clamp(x, -1., 1.); return .5 + x * (.9375 - x * x * (.625 - .1875 * x * x)); }
float eased(float x){ return eased(vec4(x)).x; }

// How much of the lamp one sees from there, past a box on the wall. The box is in the way
// if anywhere before its front the way to the lamp is inside all four of its sides.
float past(vec3 p, vec3 way, vec3 from, vec3 to){
  float deep = to.z - p.z;
  if (deep <= .5) return 1.;
  vec2 lean = way.xy / way.z, size = .5 * (to.xy - from.xy), q = p.xy - .5 * (from.xy + to.xy);
  float least = max(.8, fine * away(p));
  // How far inside each side it is: right, top, left and foot.
  vec4 inside = vec4(size - q, size + q);
  // Where it is outside, the way has until the front to get in. Where it is inside, that has
  // to last until the way gets level with the box, across or up. The shorter it is until then,
  // the sharper is the edge.
  vec2 level = clamp(max(-min(inside.xy, inside.zw), 0.) / max(abs(lean), .001), 0., deep);
  vec4 far = mix(vec4(deep), level.yxyx, step(0., inside));
  vec4 side = (inside + far * vec4(-lean, lean)) / (LARGE * far + least);
  // Most of what is there is nowhere near it.
  if (min(min(side.x, side.y), min(side.z, side.w)) <= -1.) return 1.;
  side = eased(side);
  return 1. - side.x * side.y * side.z * side.w;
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
  float least = max(.8, fine * away(p));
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
// How much of its view something takes from a spot that is so far off it, which meets it at a
// right angle: 1 right at it, and hardly any beyond \`reach\`.
vec3 takes(vec3 far, float reach){ return 1. - far * inversesqrt(far * far + reach * reach); }
// How much gets into the corner between floor and wall, into the one between the two walls,
// and into that under the ceiling. The last two are wide and soft, as a wall is so light
// itself that it gives back most of what it takes.
float nook(vec3 p){
  float out_ = max(p.z - corner.y, 0.);
  vec3 far = vec3(max(p.y - corner.x, out_), abs(p.x - meets.x), max(meets.y - p.y, out_));
  vec3 left = (1. - vec3(.5, 0, 0) * takes(far, corner.z)) * (1. - vec3(0, .13, .16) * takes(far, 2.6 * corner.z))
    * (1. - vec3(.08, .2, .16) * takes(far, 17. * corner.z));
  return left.x * left.y * left.z;
}
// The fine dark line where two walls meet: how much of a dot it takes that is so far off that
// corner and so large. It goes so wide to each side, for a \`k\` of 1.
float crease(float off, float wide, float dot_){
  wide *= corner.z / ${CORNER}.;
  return clamp((wide + .5 * dot_ - off) / dot_, 0., min(1., 2. * wide / dot_));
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
