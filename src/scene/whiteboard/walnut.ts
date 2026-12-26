import { behind } from './behind'
import { GRAIN } from './frame'
import { gloss } from './gloss'
import { lying } from './lying'

/** The walnut of the board, which is that of the bookcase: the same print, stained in
 * the same way, with the same pores, and rubbed with the same varnish. */
export const walnut = `
uniform sampler2D walnut;
${gloss}
${behind}
${lying}
const float PORES = .7;
const float VARNISH = .05;
const float COLLAR = 2.9; // How much higher the end of a sleeve is.

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  float dot_ = fine * distance(viewer, at), one = merged(dot_), turns = min(length(fwidth(facing)), 1.);
  bool onTheFrame = at.z < front + HIGH + .1;
  vec2 place = onFrame(at.xy);
  even = normalize(mix(even, onTheFrame ? onTheWhole(at.xy) : ledgeOnTheWhole(at.xy), one));
  // Odd pieces stand, and even ones lie. The grain is not quite straight, so nothing
  // comes again at the same height.
  bool stands = mod(floor(st.x + .5), 2.) > .5;
  vec2 uv = vec2((stands ? at.y : at.x) / ${GRAIN}., st.y);
  uv.y += .03 * uv.x;
  vec4 print = texture(walnut, uv);
  vec4 cloud = texture(noises, uv * vec2(.19, .43)) - .5;
  vec3 plain = vec3(.166, .062, .022);
  vec3 c = max(mix(plain, linear(print.rgb) * 1.15, 1. + .9 * cloud.a), 0.);
  c *= (1. + 1.5 * cloud.r * vec3(.92, 1.02, 1.12)) * (1. + .5 * cloud.b);
  vec3 n = emboss(even, uv, vec2(0, (print.a * 255. - 128.) / 127. * PORES));

  // Round edges are rubbed lighter over the years, here more and there less, and most
  // where they face up.
  float rubbed = clamp(open - 1., 0., 1.) * (.8 + .9 * cloud.a);
  c *= 1. + rubbed * (.15 + .4 * max(even.y, 0.));
  // What lies on the ledge is only near the lower side.
  vec2 near = at.y < edge.y + 24. ? among(at, even, way) : vec2(1);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * near.y * underNose(at, way);
  float free = mix(min(open, 1.), .9, one) * near.x;
  // It goes into the sleeves at the corners, which stand out from it. The ledge doesn't.
  if (place.x > -.05 && onTheFrame) {
    float far = max(place.y - SLEEVE, 0.);
    free *= .45 + .55 * far * inversesqrt(far * far + 9.);
    // Below, it stands on the ledge.
    free *= mix(.45, 1., smoothstep(-1., 7., at.y - edge.y));
    vec2 ends = vec2(at.x - edge.x, edge.w - at.y) - SLEEVE + vec2(way.x, -way.y) / way.z * COLLAR;
    float soft = max(dot_, .8);
    seen *= smoothstep(-soft, soft, stands ? ends.y : ends.x) * overFrame(at, way);
  }

  // Varnish sinks into the open grain, which stays dull.
  float shut = smoothstep(.1, .24, print.g), blur = mix(16., 7., shut) + 28. * turns;
  // The curves of the frame are small and light each other, as if they were less steep.
  vec3 wood = c * lit(at, normalize(n + vec3(0, 0, onTheFrame ? .6 : 0.)), seen, mix(.3, 1., free));
  vec3 r = reflect(-v, n);
  // What doesn't face the room mirrors wood, like the frame in the ledge, or the wall.
  vec3 there = r.y < 0. && at.y < edge.y ? beside_[3] : wood;
  vec3 room = mix(there, behind(r, blur), smoothstep(-.1, .3, r.z));
  c = wood + room * thrown(n, v, VARNISH * mix(.3, 1., shut)) * free;
  if (onTheFrame) c = mix(c, beside_[1], across(place.x - LINE, dot_));
  result = shown(c);
}`
