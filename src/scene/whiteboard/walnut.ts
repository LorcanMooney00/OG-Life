import { gloss } from './gloss'
import { lying } from './lying'

/** The walnut of the board, which is that of the bookcase: the same print, stained in
 * the same way, with the same pores, and rubbed with the same varnish. */
export const walnut = `
uniform sampler2D walnut;
${gloss}
${lying}
const float PORES = .7;
const float VARNISH = .045;
const float SLEEVE = 50., COLLAR = 2.9; // Where a sleeve ends on it, and how much higher that is.

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  // The grain is not quite straight, so nothing comes again at the same height.
  vec2 uv = st + vec2(0, .05 * st.x);
  vec4 print = texture(walnut, uv);
  vec4 cloud = texture(noises, uv * vec2(.19, .43)) - .5;
  vec3 plain = vec3(.18, .066, .022);
  vec3 c = max(mix(plain, linear(print.rgb) * 1.25, 1. + .9 * cloud.a), 0.);
  c *= (1. + 1.5 * cloud.r * vec3(.92, 1.02, 1.12)) * (1. + .5 * cloud.b);
  vec3 n = emboss(even, uv, vec2(0, (print.a * 255. - 128.) / 127. * PORES));

  vec2 near = among(at, even, way);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * near.y * overFrame(at, way);
  float free = open * near.x;
  // It goes into the sleeves at the corners, which stand out from it.
  vec2 place = onFrame(at.xy);
  if (place.x > -1.) {
    float far = max(place.y - SLEEVE, 0.);
    free *= .45 + .55 * far * inversesqrt(far * far + 9.);
    vec2 cast = vec2(at.x - edge.x, edge.w - at.y) - SLEEVE + vec2(way.x, -way.y) / way.z * COLLAR;
    float side = place.x < at.x - edge.x ? cast.x : cast.y;
    seen *= smoothstep(-.8, .8, side);
  }

  // Varnish sinks into the open grain, which stays dull.
  float shut = smoothstep(.1, .24, print.g), rough = mix(.62, .36, shut) + .1 * cloud.a;
  vec3 wood = c * lit(at, n, seen, mix(.3, 1., free));
  vec3 r = reflect(-v, n);
  // What it mirrors behind it is wood, too, like the frame in the ledge.
  vec3 room = mix(wood, mirrored(r, way, rough), smoothstep(-.1, .3, r.z));
  vec3 shine = room * thrown(n, v, VARNISH * mix(.3, 1., shut)) * free;
  shine += lampTone * pooled(at) * seen * glint(n, v, way, rough) * 4. * VARNISH;
  result = shown(wood + shine);
}`
