import { GRAIN } from './frame'
import { gloss } from './gloss'
import { lying } from './lying'

/** The walnut of the board, which is that of the bookcase: the same print, stained in
 * the same way, with the same pores, and rubbed with the same varnish. */
export const walnut = `
uniform sampler2D walnut;
${gloss}
${lying}
const float PORES = .7;
const float VARNISH = .028;
const vec3 HONEY = vec3(1., .88, .7);   // Its varnish has yellowed.
const float SLEEVE = 50., COLLAR = 2.9; // Where a sleeve ends on it, and how much higher that is.

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  // Odd pieces stand, and even ones lie. The grain is not quite straight, so nothing
  // comes again at the same height.
  bool stands = mod(floor(st.x + .5), 2.) > .5;
  vec2 uv = vec2((stands ? at.y : at.x) / ${GRAIN * 2}., st.y);
  uv.y += .05 * uv.x;
  vec4 print = texture(walnut, uv);
  vec4 cloud = texture(noises, uv * vec2(.19, .43)) - .5;
  vec3 plain = vec3(.18, .066, .022);
  vec3 c = max(mix(plain, linear(print.rgb) * 1.25, 1. + .9 * cloud.a), 0.);
  c *= (1. + 1.5 * cloud.r * vec3(.92, 1.02, 1.12)) * (1. + .5 * cloud.b);
  vec3 n = emboss(even, uv, vec2(0, (print.a * 255. - 128.) / 127. * PORES));

  // Round edges are rubbed lighter over the years, here more and there less, and most
  // where they face up. What faces down sees only the dark floor.
  float rubbed = clamp(open - 1., 0., 1.) * (.8 + .9 * cloud.a);
  c *= 1. + rubbed * (.25 + .6 * max(even.y, 0.));
  // What lies on the ledge is only near the lower side.
  vec2 near = at.y < edge.y + 24. ? among(at, even, way) : vec2(1);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * near.y;
  float free = min(open, 1.);
  free *= free * near.x * (1. + .5 * min(even.y, 0.));
  // It goes into the sleeves at the corners, which stand out from it. The ledge doesn't.
  vec2 place = onFrame(at.xy);
  if (place.x > -.05 && at.z < front + HIGH + .1) {
    float far = max(place.y - SLEEVE, 0.);
    free *= .45 + .55 * far * inversesqrt(far * far + 9.);
    // Below, it stands on the ledge.
    free *= mix(.45, 1., smoothstep(-1., 7., at.y - edge.y));
    vec2 ends = vec2(at.x - edge.x, edge.w - at.y) - SLEEVE + vec2(way.x, -way.y) / way.z * COLLAR;
    seen *= smoothstep(-.8, .8, stands ? ends.y : ends.x) * overFrame(at, way);
  }

  // Varnish sinks into the open grain, which stays dull.
  float shut = smoothstep(.1, .24, print.g), rough = mix(.62, .36, shut) + .1 * cloud.a - .1 * rubbed;
  vec3 wood = c * lit(at, n, seen, mix(.3, 1., free));
  vec3 r = reflect(-v, n);
  // What it mirrors behind it is wood, too, like the frame in the ledge.
  vec3 room = mix(wood, around(r, at, rough) * HONEY, smoothstep(-.1, .3, r.z));
  result = shown(wood + room * thrown(n, v, VARNISH * mix(.3, 1., shut) * (1. + 3. * rubbed)) * free);
}`
