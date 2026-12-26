import type { Program } from '../program'
import type { Block, Plan } from './plan'

/** Hands a shader what stands before the wall, and where wall and floor meet. */
export function bindShade(
  gl: WebGL2RenderingContext,
  { at }: Program,
  { bookcase, board, wall, floor, k }: Plan,
) {
  const boxes: Block[] = [bookcase, board]
  gl.uniform3fv(
    at('boxFrom'),
    boxes.flatMap(({ left, foot }) => [left, foot, wall]),
  )
  gl.uniform3fv(
    at('boxTo'),
    boxes.flatMap(({ right, top, front }) => [right, top, front]),
  )
  gl.uniform3f(at('corner'), floor, wall, CORNER * k)
}

/** How far up the wall and out on the floor their corner is in the shade. */
const CORNER = 150

/**
 * What keeps the light off a spot: the bookcase and the board, which stand out from the
 * wall as plain boxes. Each has its shadow from the lamp, and all around it a soft shade
 * where less of the room is in sight. Both are worked out in one go, so there are no
 * steps in them.
 */
export const shade = `
uniform vec3 boxFrom[2], boxTo[2]; // The bookcase and the board.
uniform vec3 corner; // Where floor and wall are, and how far the shade in between reaches.
uniform float fine;  // The size of a dot, for each unit that it is away.
const float LARGE = .2; // The lamp, for its distance: how soft shadows get.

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
  vec4 side = max(eased((inside + deep * vec4(-lean, lean)) / (LARGE * deep + least)), step(0., inside));
  // The two corners in between cast a slanting edge, which begins sharp at the wall.
  float steep = max(length(lean), .001);
  vec2 aside = vec2(-lean.y, lean.x) / steep;
  float off = dot(q, aside);
  vec2 to_ = size * sign(aside) * (off < 0. ? -1. : 1.) - q;
  float far = clamp(dot(to_, lean) / (steep * steep), 0., deep);
  float edge = eased((dot(size, abs(aside)) - abs(off)) / (LARGE * far + least));
  return 1. - side.x * side.y * side.z * side.w * edge;
}
// The same past everything. What is part of the bookcase or the board leaves that out.
float shaded(vec3 p, vec3 way){
  return past(p, way, boxFrom[0], boxTo[0]) * past(p, way, boxFrom[1], boxTo[1]);
}

// How much of the room a box hides from there, up to a half right beside it. More on
// the right and below, as most of the soft light comes from the other side, too.
float beside(vec3 p, vec3 from, vec3 to){
  float deep = max(to.z - p.z, 0.);
  p.xy += vec2(-.22, .22) * deep;
  vec4 far = vec4(to.xy - p.xy, p.xy - from.xy);
  vec4 part = far * inversesqrt(far * far + deep * deep + .25);
  return .25 * (part.x + part.z) * (part.y + part.w) * step(.5, deep);
}
// How open a spot on the wall or the floor is to the soft light of the room.
float roomy(vec3 p){
  float far = max(max(p.y - corner.x, p.z - corner.y), 0.);
  float low = .5 - .5 * far * inversesqrt(far * far + corner.z * corner.z);
  return (1. - .75 * beside(p, boxFrom[0], boxTo[0])) * (1. - .75 * beside(p, boxFrom[1], boxTo[1])) * (1. - low);
}
`
