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
vec4 glass(vec3 v){
  vec3 n = normalize(facing);
  bool behind = !gl_FrontFacing;
  if (behind) n = -n;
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
