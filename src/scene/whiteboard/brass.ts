import { gloss } from './gloss'

/** Brass that has been there for a while: warm, rubbed bright on its edges, and brown
 * where no hand gets to. */
export const brass = `
${gloss}
const vec3 METAL = vec3(1., .61, .2);
const vec3 BROWN = vec3(.8, .52, .34);

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  vec4 worn = texture(noises, at.xy / 190.) - .5;
  vec4 fibre = texture(noises, st * vec2(1.3, 9.)) - .5;
  vec3 n = even;
  float rough = clamp(.3 + .35 * worn.a + .2 * fibre.b, .12, .6);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * overFrame(at, way);
  vec3 r = reflect(-v, n);
  vec3 c = mirrored(r, way, rough) * mix(.25, 1., open) * mix(.5, 1., smoothstep(-.6, .3, r.z));
  c += lampTone * pooled(at) * seen * glint(n, v, way, rough) * 1.2;
  c += .1 * lit(at, n, seen, open);
  float bright = dot(c, vec3(.3, .5, .2));
  c *= METAL * mix(BROWN, vec3(1), smoothstep(0., .6, bright * open));
  c *= 1. + .35 * worn.r + .12 * fibre.b;
  result = shown(c);
}`
