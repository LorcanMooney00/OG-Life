/** How bright a small light is once the shelf is lit, and that is its `dim`. */
export const FULL = 1.38
/** The least that such a light is from its middle to its edge, in dots. */
const LEAST = 1.2

// What shows what is behind it. The colour is light that is added, and the last
// number is how much it hides.
export const clear = `
vec4 litUp(){
  float far = length(st), near = max(1. - far, 0.);
  // From further away a light is finer than a dot, and would go on and off as it moves from
  // one to the next. There it is as large as that, and fainter instead.
  float heart = 0., dot_ = ${LEAST.toFixed(1)} * apart * fwidth(st.x);
  if (grainScale > 0.) heart = 1. - smoothstep(max(grainScale, dot_) * .6, max(grainScale, dot_), far);
  if (dot_ > grainScale) heart *= grainScale / dot_;
  vec3 tint = pow(colour, vec3(1. / 2.2));
  float on = min(dim / ${FULL.toFixed(2)}, 1.) * (1. - settle);
  return vec4(tint * near * near * near * .5 + mix(tint, vec3(1), .45) * heart, heart) * on;
}

// How much of a small window a reflection sees that looks along \`r\`. \`bar\` is
// how wide the bars across it are.
float pane(vec3 r, vec3 way, vec2 size, float bar){
  vec3 right = normalize(cross(vec3(0, 1, 0), way));
  vec2 p = vec2(dot(r, right), dot(r, cross(way, right))) / size, q = abs(p);
  vec2 inside = 1. - smoothstep(.8, 1., q), bars = smoothstep(0., bar, q);
  return step(0., dot(r, way)) * inside.x * inside.y * bars.x * bars.y * (.7 + .3 * p.y);
}

// The same of something large and soft that shines in the cold outside. It goes
// along the edge of a ball, is brightest on its outer side and fades to its end.
float soft(vec3 r, vec3 way, vec2 size){
  vec3 along = normalize(cross(way, vec3(0, 0, 1)));
  vec2 p = vec2(dot(r, along), dot(r, cross(way, along))) / size, q = abs(p);
  float ends = (1. - smoothstep(.5, 1., q.x)) * smoothstep(-1.1, .5, p.x);
  return step(0., dot(r, way)) * ends * smoothstep(-1.1, .8, p.y) * smoothstep(-1.1, .8, p.y) * (1. - smoothstep(.82, 1., p.y));
}

// Clear glass shows only where it turns away, as a thin bright line, and where
// it reflects the window. On a ball that is high on the left, bent as the ball
// is, and once more, small, low on the right. With no \`grainScale\` it is a ball
// out in the cold, and holds the evening in it as far as \`open\` is below 1.

// A jar of thick clear glass stands in the room. A tall window on the side of the lamp goes
// round its belly and up over its shoulder, crisp and with its bars, and once more, faint,
// from the inside of the wall behind it. A narrow one is opposite.
//
// What is behind the glass cannot be read here, so what the glass bends is painted. At its
// edge one looks along the wall: a bright line at the very end, a dark band, and light
// again where the inside begins. Its floor is a lens, that gathers the lamp on the far side
// from it and draws out the colours of the pens that stand on it.
//
// \`st\` is how far across the jar a spot is and how far up, both from 0 to 1. \`open\` is how
// thick the glass is there, from 1 to 2, and below 0 on the inside.
float strip(float a, float at_, float wide, float soft_){
  return 1. - smoothstep(wide - soft_, wide, abs(a - at_));
}
vec4 jar(vec3 v, vec3 n, bool behind){
  bool within_ = open < 0.;
  float nv = clamp(dot(n, v), 0., 1.), thick = clamp(abs(open) - 1., 0., 1.);
  float out_ = sqrt(max(1. - nv * nv, 0.)); // 0 where it faces the reader, and 1 at its edge.
  vec3 r = reflect(-v, n), way = toward(at);
  vec2 round_ = r.xz / max(length(r.xz), .001), side = n.xy / max(length(n.xy), .001);
  float up = st.y, steep = 1. - smoothstep(.45, .8, abs(n.y));
  float lamp_ = max(dot(r, way), 0.), lamp4 = lamp_ * lamp_ * lamp_ * lamp_, lamp16 = lamp4 * lamp4 * lamp4 * lamp4;

  float over = round_.y * .998 + .05 * round_.x, bars = smoothstep(.012, .035, abs(over)) * smoothstep(.004, .011, abs(up - .635));
  float tall = smoothstep(.12, .14, up) * (1. - smoothstep(.76, .8, up)) * steep;
  float window = step(round_.x, 0.) * strip(over, 0., .38, .05) * bars * tall * (.3 + .75 * smoothstep(.1, .75, up)) * (.8 - 1.1 * over);
  float other = step(0., round_.x) * strip(round_.y, -.46, .1, .05) * tall;
  float spark = 1.5 * lamp16 * lamp16 * lamp16 * lamp16 * lamp16 + .3 * lamp16 + .1 * lamp4 * (1. - steep);

  float line = smoothstep(.962, .988, out_), dark = smoothstep(.84, .93, out_) * (1. - smoothstep(.955, .975, out_));
  float again = strip(out_, .905, .022, .018);
  // The edge is brightest towards the lamp and across from there, and never the same all along.
  float lit = .3 + .7 * abs(dot(way.xy, side)) / max(length(way.xy), .001);
  lit *= 1.5 - .58 * smoothstep(0., .22, abs(up - .8)) - .5 * smoothstep(.05, .35, up);
  // Its thread and its lip are bright on top, and dark below.
  float ring = smoothstep(.835, .85, up), above = ring * (.6 * smoothstep(.35, .7, n.y) + smoothstep(.8, .95, n.y)), below = ring * smoothstep(.15, .7, -n.y);
  float slab = 1. - smoothstep(.085, .125, up);

  vec3 light = grade(vec3(1., .92, .8) * pooling(at) * dim), green = vec3(.84, .98, .88), warm = vec3(1., .72, .42);
  vec3 c = vec3(0);
  float hides = 0.;
  if (within_) {
    // Its floor, seen from above, with a bright line all round where it turns up.
    float turn = slab * strip(n.y, .62, .3, .22);
    c = green * (.05 * slab + .26 * line * lit) + vec3(1., .97, .9) * (turn * (.16 + .4 * smoothstep(-.4, .9, side.x * .6 - n.z)) + (behind ? .05 * window : .25 * spark));
    hides = .1 * slab + .12 * line;
  } else if (behind) {
    c = green * (.03 * slab + .16 * line * lit) + vec3(1., .96, .88) * (.35 * spark + .1 * other);
    hides = .06 * slab + .14 * dark;
  } else {
    float across = st.x * 2. - 1., foot = up * 11.1;
    c = green * (.012 + .55 * line * lit + .04 * dark + .2 * again * lit * steep + .34 * above + .05 * below)
      + vec3(1., .97, .9) * (.3 * other + spark) + vec3(.92, .98, 1.) * .9 * window;
    c += thick * (1. - slab) * green * .06;
    // The floor from the side.
    float gathers = smoothstep(-.3, .75, across) * (1. - smoothstep(.75, 1., across));
    float upper = strip(foot, .92, .07, .05), lower = strip(foot, .2, .1, .08);
    c += slab * (green * (.09 + .13 * foot * foot) + warm * gathers * .6 * strip(foot, .42, .34, .3)
      + vec3(1., .98, .9) * (upper * (.4 + .5 * abs(across)) + lower * (.38 + .5 * gathers)));
    float echo = slab * smoothstep(.2, .8, foot) * .3;
    vec3 inks = vec3(.1, .3, .72) * strip(across, -.36, .26, .2) + vec3(.85, .15, .12) * strip(across, .07, .24, .18) + vec3(.05, .45, .24) * strip(across, .5, .24, .2);
    c += echo * inks;
    hides = .02 + .5 * dark * steep + .34 * below + .1 * above + .4 * line + .2 * slab + .25 * window + .4 * spark;
  }
  return vec4(light * c, clamp(hides, 0., .95));
}

vec4 glass(vec3 v){
  vec3 n = normalize(facing);
  bool behind = !gl_FrontFacing;
  if (behind) n = -n;
  if (grainScale > 1.5) return jar(v, n, behind);
  float away = 1. - clamp(dot(n, v), 0., 1.), edge = away * away * away, shine = 0.;
  bool cold = grainScale == 0.;
  if (!behind) {
    vec3 r = reflect(-v, n);
    if (cold) shine = 1.1 * soft(r, normalize(vec3(-.66, .62, -.42)), vec2(.7, .36))
      + .5 * soft(r, normalize(vec3(.78, -.42, -.46)), vec2(.42, .09));
    else shine = .62 * pane(r, normalize(vec3(-.67, .72, -.17)), vec2(.26, .34), .08)
      + .34 * pane(r, normalize(vec3(.9, -.34, -.26)), vec2(.08, .26), .001);
  }
  // The line is brightest towards the lamp, and across from there.
  vec2 lit = normalize(toward(at).xy), side = n.xy / max(length(n.xy), .001);
  float along = dot(lit, side), line = edge * edge * (.35 + .5 * along * along);
  vec3 light = grade(vec3(1., .88, .72) * pooling(at) * dim);
  if (cold) {
    float night = max(1. - open, 0.);
    vec3 deep = mix(vec3(.036, .078, .15), vec3(.01, .02, .046), smoothstep(-.35, .6, n.y));
    return vec4(light * vec3(.62, .85, 1.15) * (.006 + .9 * line * edge + shine) + deep * night + vec3(1., .42, .12) * max(open - 1., 0.) * edge,
      max(.01 + .3 * edge * edge + .35 * shine, night));
  }
  return vec4(light * (.025 + .1 * edge + line + shine), .03 + .3 * edge + .4 * shine);
}
`
