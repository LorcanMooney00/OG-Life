import { gloss } from './gloss'

/** The enamel that is written on. It hardly changes from one end to the other, and has
 * a soft gloss that stays with the room while the board goes past. */
export const enamel = `
uniform vec3 colour;
uniform float bright;  // How much its gloss shows.
${gloss}
const float IN = 24.;            // How far the frame covers it.
const float WINDOW = 4600.;      // How far from the wall the window is that shines in it.

void main(){
  vec3 v = normalize(viewer - at), way = toLamp(at);
  float seen = past(at, way, boxFrom[0], boxTo[0]);
  vec3 c = colour * calm(lit(at, vec3(0, 0, 1), seen, 1.));

  // The frame takes some of the room from it all around, and some of the lamp above and
  // on the left.
  vec4 far = max(vec4(at.xy - edge.xy, edge.zw - at.xy) - IN, 0.);
  vec4 shade = .5 + .5 * far * inversesqrt(far * far + 40.);
  vec2 cast = smoothstep(vec2(-5., -4.), vec2(6., 8.), far.xw);
  c *= mix(.45, 1., shade.x * shade.y * shade.z * shade.w) * mix(.86, 1., cast.x * cast.y);

  // It isn't quite flat, which one sees only in what it mirrors.
  vec2 lean = vec2(texture(noises, at.xy / 1500.).r, texture(noises, at.yx / 1300. + .4).r) - .5;
  vec3 r = reflect(-v, vec3(0, 0, 1)) + vec3(.09 * lean, 0);
  // Where it shows the window, seen as if that were a picture far behind the wall.
  float glow = exp((dot(normalize(r), way) - 1.) * 5.);
  vec2 pane = at.xy + r.xy / r.z * (WINDOW - at.z) - vec2(edge.z * .5 + edge.x * .5 + 1900., edge.w * .5 + edge.y * .5 + 300.);
  pane = (vec2(900., 1700.) - abs(pane)) / 700.;
  pane = .5 + .5 * pane * inversesqrt(1. + pane * pane);
  vec3 shine = lampTone * glow + skyTone * 1.2 * pane.x * pane.y;
  c += shine * bright;
  result = shown(c);
}`
