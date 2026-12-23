export const scatter = `
const float SCATTER_GLOW = .5;   // How much lamplight comes through pale paper,
const float SCATTER_DARK = .3;   // and through the dark theme's paper.
const vec3 SCATTER_TINT = vec3(1., .85, .63); // The warmth it picks up inside.
const float SCATTER_SOFT = .3;   // How far light wraps round a curl.
const float SCATTER_INK = .3;    // How clearly the other side's writing shows.
const float SCATTER_CLOUD = .2;  // Uneven pulp, as in a sheet held to a lamp.
const float SCATTER_GUTTER = .3; // What is left of the glow at the gutter,
const float SCATTER_STACK = .15; // and behind another leaf.
const float SCATTER_EDGES = .18; // Warmth between the cut edges of a stack.
const float SCATTER_COVER = .5;  // How much covers soften as they turn away.
#ifdef PHONE
const int SCATTER_TAPS = 5;
#else
const int SCATTER_TAPS = 8;
#endif

// How much of the lamp reaches the other side of a sheet. \`lit\` cannot say,
// because a sheet seen from behind is always in its own shadow. These reads
// start clear of the sheet and spread along it, so its curl does not count.
float farLit(vec3 n){
  vec3 across = cross(n, lamp);
  across /= max(length(across), .01);
  float clear = pool.z * .12, wide = clear * .3;
  vec3 other = cross(n, across), from = at + lamp * clear;
  vec3 a = ALONG(light, across).xyz * wide, b = ALONG(light, other).xyz * wide;
  vec3 p = (ALONG(light, from) + light[3]).xyz * .5 + .5;
  float turn = 6.2831853 * noise(gl_FragCoord.xy), sum = 0.;
  for (int i = 0; i < SCATTER_TAPS; i++) {
    float t = turn + float(i) * 2.3999632;
    sum += texture(shadows, p + (a * cos(t) + b * sin(t)) * sqrt((float(i) + .5) / float(SCATTER_TAPS)));
  }
  return sum / float(SCATTER_TAPS);
}

// Light that goes into a material and comes out somewhere else. \`beam\` is the
// lamp's colour and strength here, and \`toLamp\` is negative on the far side.
vec3 scatter(Surface s, vec3 v, vec3 beam, float toLamp, float lit){
  if (kind == WOOD || kind == BRASS) return vec3(0);
  // Light seeps down between the pages, so their shadow is warmest at the top.
  if (kind == EDGES) return s.base * beam * SCATTER_TINT * SCATTER_EDGES * exp(min(st.y, 0.) * .12) * (1. - lit) * (1. - settle);
  // A page facing the lamp gets nothing, so it stays the real page's colour.
  if (toLamp > SCATTER_SOFT) return vec3(0);
  float past = max(toLamp + SCATTER_SOFT, 0.);
  vec3 soft = s.base * (past * past / (4. * SCATTER_SOFT) - max(toLamp, 0.));
  if (kind != PAPER) return soft * beam * SCATTER_TINT * SCATTER_COVER;

  // The corner of a sheet is always blank, which tells ink from paper.
  vec3 sheet = linear(textureLod(art, vec2(.005), 0.).rgb);
  // Soft enough to be inside the sheet. Any softer and it looks like dirt.
  vec3 other = linear((gl_FrontFacing ? textureLod(back, vec2(1. - st.x, st.y), 2.) : textureLod(art, st, 2.)).rgb);
  vec3 ink = mix(vec3(1), min(other / max(sheet, .001), 1.), SCATTER_INK);
  float cloud = textureLod(noises, st * vec2(texel.y / texel.x, 1.) * 2.5, 1.).r - .5;
  float through = smoothstep(-SCATTER_SOFT, .42, -toLamp) * (1. + SCATTER_CLOUD * cloud);
  through *= mix(SCATTER_GUTTER, 1., smoothstep(0., .5, st.x));
  // Side-on to the lamp, a sheet would find itself, so this eases in.
  float away = smoothstep(0., .3, -toLamp);
  if (away > 0.) through *= mix(1., mix(SCATTER_STACK, 1., farLit(s.flat_)), away);
  // Dark paper glows without the tint, which would turn it orange.
  vec3 glow = mix(vec3(SCATTER_DARK), SCATTER_TINT * SCATTER_GLOW, smoothstep(0., .5, sheet.g));
  // Pale ink in the dark theme must not glow brighter than the paper round it.
  return beam * (soft + min(s.base, sheet) * ink * glow * through);
}
`
