import { gloss } from './gloss'
import { withInk } from './inked'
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
uniform vec3 colour, edging;
in vec3 light;
${gloss}
${laminate}
${withInk}
const float STRAIGHT = .04; // How much it throws back of what is straight before it.

void main(){
  vec3 v = normalize(viewer - at);
  vec2 spot = at.xy - vec2(.5 * (edge.x + edge.z), edge.w);
  vec3 made = uneven(spot);

  // Right beside the frame it is that which is mirrored, and not the room.
  float left = framed(at.xy), in_ = onFrame(at.xy).x - IN, dot_ = fine * distance(viewer, at);
  float room = mix(.45, 1., smoothstep(0., 9., in_));

  // How much one sees of the room in it: the lower the glance, the more. What is wiped off
  // scatters that, and shows best there.
  vec3 r = reflect(-v, normalize(vec3(made.xy, 1)));
  float back = thrown(vec3(0, 0, 1), v, STRAIGHT);
  vec3 c = colour * (1. - .05 * made.z) * light * left * ((1. - back) / (1. - STRAIGHT));
  c += mirrored(spot, vec2(at.x - edge.x, edge.z - at.x), r) * (1. - .9 * made.z) * room * (back / STRAIGHT);

  // The laminate is rounded where it ends, and that catches the light before the brass.
  c += edging * max(1. - abs(in_ - 1.3) / 1.1, 0.) * (1. - merged(dot_));
  // A dot that is partly over the line of brass shows some of that.
  c = mix(beside_[1], c, across(in_, dot_));
  result = shown(c);
  result.rgb = withInk(result.rgb, at.xy);
}`
