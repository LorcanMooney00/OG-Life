import { gloss } from './gloss'

/** The enamel that is written on. It hardly changes from one end to the other, and has
 * a soft gloss that stays with the room while the board goes past. */
export const enamel = `
uniform sampler2D enamel;
uniform vec3 colour;
uniform vec2 bright;   // How much its gloss shows, and the most that this adds.
${gloss}
const float METRE = 700.;
const float OPPOSITE = 4600.; // How far off the wall across the room is, which shines in it.

void main(){
  vec3 v = normalize(viewer - at), way = toLamp(at);
  float seen = past(at, way, boxFrom[0], boxTo[0]);
  // Red and blue are how the steel is bent a little, and green is what wiping has left.
  vec3 made = texture(enamel, at.xy / METRE / vec2(1.6, -.8)).rgb;
  float haze = made.g - .502;
  vec3 c = colour * (1. - .035 * haze) * calm(lit(at, vec3(0, 0, 1), seen, 1.));

  // The frame takes some of the room from it all around, and some of the lamp above and
  // on the left.
  vec4 far = max(vec4(at.xy - edge.xy, edge.zw - at.xy) - IN, 0.);
  vec4 shade = .5 + .5 * far * inversesqrt(far * far + 14.);
  vec2 dark = smoothstep(vec2(-5., -4.), vec2(6., 8.), far.xw);
  float left = mix(.62, 1., shade.x * shade.y * shade.z * shade.w) * mix(.92, 1., dark.x * dark.y);
  c *= left + left * (1. - left) * vec3(.08, 0, -.12);

  // What it mirrors is as far off as the room is deep, and so it goes along with the
  // reader, only slower than the board goes past.
  vec3 r = reflect(-v, normalize(vec3((made.br - made.g) * vec2(-.03, .03), 1)));
  vec3 spot = at + r * (OPPOSITE / max(r.z, .2)) - vec3(edge.xy + edge.zw, 0) * .5;
  vec3 shine = around(normalize(vec3(spot.xy, OPPOSITE)), at, .45 + .4 * haze) * bright.x;
  c += shine / (1. + shine / bright.y);
  // A dot that is partly over the line of brass shows some of that.
  c = mix(beside_[1], c, across(onFrame(at.xy).x - IN, fine * distance(viewer, at)));
  result = shown(c);
}`
