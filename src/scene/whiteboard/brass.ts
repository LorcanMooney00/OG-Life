import { gloss } from './gloss'

/** Brass that has been there for a while: warm, rubbed bright where hands get to, and
 * brown where they don't. */
export const brass = `
${gloss}
const vec3 METAL = vec3(1., .59, .21);
const vec3 BROWN = vec3(.75, .5, .36);
const vec3 CREAM = vec3(1.05, .94, .72); // As bright as it gets, so that it never glints green.

void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  vec4 worn = texture(noises, at.xy / 190.) - .5, dull = texture(noises, at.yx / 45.) - .5;
  vec4 fibre = texture(noises, st * vec2(.9, 3.2)) - .5;
  float rough = clamp(.27 + .3 * worn.a + .2 * dull.a + .15 * fibre.b, .12, .7);
  float rubbed = clamp(open - 1., 0., 1.), free = min(open, 1.);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * overFrame(at, way);
  vec3 r = reflect(-v, n);
  // It has a colour of its own, which that of the lamp doesn't cover in the evening.
  vec3 c = around(r, at, rough);
  c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .45);
  // Seen in itself, it gets darker and redder.
  c *= mix(METAL * .3, vec3(1), smoothstep(.1, .9, free)) * mix(.4, 1., smoothstep(-.6, .3, r.z));
  c += .06 * lit(at, n, seen, free);
  float bright = dot(c, vec3(.3, .5, .2));
  c *= METAL * mix(BROWN, vec3(1), smoothstep(0., .55, bright));
  c *= (1. + .35 * worn.r + .15 * fibre.b + .2 * rubbed) * (1. - .3 * max(dull.r, 0.)) * mix(.35, 1., smoothstep(0., .1, open));
  result = shown(CREAM * (1. - exp(-1.3 * c / CREAM)));
}`
