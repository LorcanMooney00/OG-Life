import { gloss } from './gloss'

/** Brass that has been there for a while: warm, rubbed bright where hands go, and dull
 * where they don't. */
export const brass = `
${gloss}
const vec3 METAL = vec3(1., .66, .27);

void main(){
  vec3 even = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  vec4 worn = texture(noises, at.xy / 260.) - .5;
  vec3 n = even;
  float rough = .34 + .5 * worn.a;
  float seen = past(at, way, boxFrom[0], boxTo[0]);
  vec3 lamp = lampTone.rgb * pooled(at) * seen;
  vec3 room = around(reflect(-v, n), at, rough) * (.35 + .65 * open);
  vec3 c = METAL * (room + lamp * glint(n, v, way, rough) + .25 * lit(at, n, seen, open)) * mix(.45, 1., open);
  result = shown(c);
}`
