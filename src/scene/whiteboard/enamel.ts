import { gloss } from './gloss'

/** The enamel that is written on. */
export const enamel = `
uniform vec3 colour;
uniform vec4 inside;   // Its edges at the frame: left, foot, right, top.
${gloss}
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  // The board doesn't stand in its own light, only in the bookcase's.
  float seen = past(at, way, boxFrom[0], boxTo[0]);
  // The frame takes some of the room from it all around.
  vec4 far = max(vec4(at.xy - inside.xy, inside.zw - at.xy), 0.);
  vec4 shade = .5 + .5 * far * inversesqrt(far * far + 36.);
  float open = shade.x * shade.y * shade.z * shade.w;
  vec3 c = colour * lit(at, n, seen, open);
  c += around(reflect(-v, n), at, .35) * .03;
  result = shown(c);
}`
