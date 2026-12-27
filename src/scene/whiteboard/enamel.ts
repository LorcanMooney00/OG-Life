import { gloss } from './gloss'
import { laminate } from './laminate'

/** It hangs in clear light, which hardly changes from one end to the other. So it is
 * enough to know it at the corners of a net. */
export const enamelSpread = `
out vec3 light;
void spread(){
  light = calm(steady(at, vec3(0, 0, 1), shaded(at, toLamp(at)), vec2(1)));
}`

/** What is written on: white under a clear laminate, which shows the room behind the
 * reader. That stays with the room while the board goes past, as in any mirror. */
export const enamel = `
uniform sampler2D enamel;
uniform vec3 colour, edging;
in vec3 light;
${gloss}
${laminate}
const float METRE = 700.;
const float STRAIGHT = .04; // How much it throws back of what is straight before it.

void main(){
  vec3 v = normalize(viewer - at);
  // Red and blue are how it is bent a little, and green is what wiping has left. The same
  // picture, turned and larger, has the long waves of the whole board, and says where
  // anything was wiped off at all.
  vec3 made = texture(enamel, at.xy / METRE / vec2(1.6, -.8), .7).rgb;
  vec3 broad = texture(enamel, at.yx / METRE / vec2(4.7, 2.6)).rgb;
  float haze = (made.g - .502) * mix(.35, 1.25, smoothstep(.44, .6, broad.g));
  vec2 bent = vec2(-.009, .009) * (made.br - made.g) + vec2(-.015, .015) * (broad.br - broad.g);

  // Right beside the frame it is that which is mirrored, and not the room.
  float left = framed(at.xy), in_ = onFrame(at.xy).x - IN, dot_ = fine * distance(viewer, at);
  float room = mix(.45, 1., smoothstep(0., 9., in_));

  // Where one sees the other side of the room in it, and how much of that: the lower the
  // glance, the more. What is wiped off scatters it, and shows best there.
  vec3 r = reflect(-v, normalize(vec3(bent, 1)));
  vec2 spot = at.xy + r.xy * (ACROSS * large / max(r.z, .08)) - vec2(.5 * (edge.x + edge.z), edge.w);
  float back = thrown(vec3(0, 0, 1), v, STRAIGHT);
  vec3 c = colour * (1. - .05 * haze) * light * left * ((1. - back) / (1. - STRAIGHT));
  c += mirrored(spot) * (1. - .9 * haze) * room * (back / STRAIGHT);

  // The laminate is rounded where it ends, and that catches the light before the brass.
  c += edging * max(1. - abs(in_ - 1.3) / 1.1, 0.) * (1. - merged(dot_));
  // A dot that is partly over the line of brass shows some of that.
  c = mix(beside_[1], c, across(in_, dot_));
  result = shown(c);
}`
