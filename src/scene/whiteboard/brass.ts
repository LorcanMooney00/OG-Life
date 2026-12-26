import { behind } from './behind'
import { gloss } from './gloss'

/** Polished brass. Most of what one sees of it is the room, in its own colour, and some
 * of it is lit as paint is, so that it is never black. */
export const brass = `
${gloss}
${behind}
// It is not the same all over: a little dull here, and rubbed bright there.
const vec3 DULL = vec3(.571, .323, .078), BRIGHT = vec3(.716, .479, .166);
const float WAVES = .12;

void main(){
  vec3 v = normalize(viewer - at), way = toLamp(at);
  float dot_ = fine * distance(viewer, at), in_ = onFrame(at.xy).x;
  float turns = min(length(fwidth(facing)), 1.);
  vec3 n = normalize(facing);
  if (at.y > edge.y) n = onTheWhole(n, at.xy, dot_);
  vec4 cloud = texture(noises, at.xy / 150.) - .5;
  float dull = clamp(.5 - 2.4 * cloud.r, 0., 1.);
  vec3 metal = mix(BRIGHT, DULL, dull);
  // It was polished by hand, so what it shows is never quite straight.
  n = normalize(n + vec3(cloud.a, texture(noises, at.yx / 110.).a - .5, 0) * WAVES);

  // What doesn't face the room shows what is there instead: the wall outside, the enamel
  // inside, and brass in its hollows.
  vec3 r = reflect(-v, n);
  // The thin line is as good as flat, or it would gleam from one end to the other.
  vec3 room = in_ > LINE + .05 ? reflect(-v, normalize(n + vec3(0, 0, 3))) : r;
  vec3 c = behind(room, 1.5 + 4.5 * dull + 28. * turns);
  vec3 near = mix(mix(beside_[0], beside_[1] * 1.7, smoothstep(2., 5., in_)), beside_[2], smoothstep(16., 20., in_));
  if (at.y < edge.y) near = r.y < 0. ? mix(beside_[3], beside_[0], .4) * vec3(1.1, .95, .75) : beside_[1];
  c = mix(c, near, smoothstep(.15, -.15, r.z));
  float free = min(open, 1.);
  c *= mix(metal * .4, vec3(1), smoothstep(.1, .95, free));
  float seen = past(at, way, boxFrom[0], boxTo[0]) * overFrame(at, way) * underNose(at, way);
  c = c * .78 * (metal + (1. - metal) * thrown(n, v, 0.)) + .22 * metal * lit(at, n, seen, free);
  // Nothing gets into the slot of a screw.
  c *= smoothstep(-.02, .1, open);
  // A dot on the thin line shows some of the enamel, and some of the wood where that is bare.
  c = mix(c, beside_[2], across(in_ - IN, dot_));
  result = shown(c);
}`
