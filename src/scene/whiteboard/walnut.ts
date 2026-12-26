import { gloss } from './gloss'
import { lying } from './lying'

/** The walnut of the board, which is that of the bookcase: the same print, stained in
 * the same way, with the same pores, and rubbed with the same varnish. */
export const walnut = `
uniform sampler2D walnut;
${gloss}
${lying}
const float PORES = .7;
const float VARNISH = .04;

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  vec4 print = texture(walnut, st);
  vec4 cloud = texture(noises, st * vec2(.19, .43)) - .5;
  vec3 plain = vec3(.18, .066, .022);
  vec3 c = max(mix(plain, linear(print.rgb) * 1.25, 1. + .9 * cloud.a), 0.);
  c *= (1. + 1.5 * cloud.r * vec3(.92, 1.02, 1.12)) * (1. + .5 * cloud.b);
  vec3 n = emboss(even, st, vec2(0, (print.a * 255. - 128.) / 127. * PORES));

  // Varnish sinks into the open grain, which stays dull.
  float shut = smoothstep(.1, .24, print.g), rough = mix(.66, .42, shut);
  vec2 near = beside(at, even, way);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * near.y, some = mix(.4, 1., open * near.x);
  vec3 lamp = lampTone.rgb * pooled(at) * seen;
  vec3 shine = lamp * glint(n, v, way, rough) * 4. * VARNISH;
  shine += around(reflect(-v, n), at, rough) * thrown(n, v, VARNISH * mix(.4, 1., shut)) * open * near.x;
  result = shown(c * lit(at, n, seen, some) + shine);
}`
