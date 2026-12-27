export const rough = `
// How rough each material is where it is most polished, then where it is
// dullest. 0 is a mirror and 1 is chalk. Bring a pair together to even it out.
const vec2 ROUGH_LEATHER = vec2(.4, .66);
const vec2 ROUGH_FOIL = vec2(.47, .66);
const vec2 ROUGH_WOOD = vec2(.42, .72);
const vec2 ROUGH_BRASS = vec2(.46, .52);
const float ROUGH_BRICK = .46;
// How far relief too fine for the screen blurs a shine instead of sparkling.
const float ROUGH_STEADY = .2;

// How much hands have polished this spot of leather, from 0 to 1.
float handPolish(){
  // Hands rub the raised bands of a spine most, and hook the top of it to pull
  // the book out.
  if (isSpine()) {
    vec4 b = abs(st.y - vec4(.075, .2, .36, .8));
    float band = min(min(b.x, b.y), min(min(b.z, b.w), abs(st.y - .925)));
    return max(max(1. - smoothstep(.008, .026, band), 1. - st.y * 14.), .5);
  }
  // A cover is held by its rim, and lifted where a thumb finds it.
  vec2 rim = min(st, 1. - st) / texel, thumb = (st - vec2(1., .62)) / texel;
  return clamp(max(1. - min(rim.x, rim.y) / 26., .9 * exp(-dot(thumb, thumb) / 14000.)), 0., 1.);
}

// How polished each spot is, and how strongly it reflects.
void polish(inout Surface s){
  s.rough = .8; s.gloss = .03;
  // Paper is even, so that it ends as exactly the page's own colour.
  if (kind == PAPER) { s.rough = .95; s.gloss = .012; return; }
  if (kind == EDGES) { s.rough = .96; s.gloss = .015; return; }
  if (kind == LEATHER) {
    // Counted in the artwork's own pixels, so patches are the same size and
    // shape on a narrow spine as on a wide cover.
    vec4 worn = texture(noises, st / texel / 300.);
    // Hands miss the valleys of the grain and whatever is pressed in.
    float pressed = max(.5 - s.print.r, 0.);
    float dull = .3 + .5 * smoothstep(.36, .72, worn.r * .5 + worn.a * .3 + worn.g * .2)
      - .6 * handPolish() + .6 * (.75 - s.height) + 1.6 * pressed;
    // Foil goes on unevenly, and a spine's is rubbed more than a cover's.
    float rubbed = .7 * smoothstep(.3, .7, worn.g * .5 + worn.r * .5) + (isSpine() ? .3 : 0.);
    s.rough = mix(mix(ROUGH_LEATHER.x, ROUGH_LEATHER.y, clamp(dull, 0., 1.)), mix(ROUGH_FOIL.x, ROUGH_FOIL.y, rubbed), s.gold);
    s.gloss = .045 * (.75 + .33 * s.height) * (1. - 1.6 * pressed);
  } else if (kind == WOOD) {
    // Varnish sinks into the open grain, which stays dull.
    float shut = smoothstep(.1, .24, s.height), dull = .28;
#ifndef PHONE
    vec4 worn = texture(noises, st * 2.);
    dull = .55 * smoothstep(.34, .72, worn.r * .6 + worn.b * .4);
#endif
    s.rough = mix(ROUGH_WOOD.x, ROUGH_WOOD.y, min(dull + 1. - shut, 1.));
    // Rubbed until it shines, as what is turned on a lathe can be.
    if (grainScale > 1.) s.rough *= .42;
    s.gloss = .04 * mix(.35, 1.1, shut) * grainScale;
  } else if (kind == BRICK) {
    // Less of it is plastic that has been polished, and more is card or twine.
    s.rough = ROUGH_BRICK * grainScale; s.gloss = .045 / (grainScale * grainScale);
    // The white body of a pen is duller than its cap, as it is on the ledge of the board.
    if (grainScale < 1.) s.rough *= 1. + .7 * smoothstep(.3, .6, min(s.base.r, min(s.base.g, s.base.b)));
  } else if (kind == BRASS) {
    // Fingers have left faint smudges.
    vec4 worn = texture(noises, st * 6.);
    s.rough = mix(ROUGH_BRASS.x, ROUGH_BRASS.y, smoothstep(.3, .75, worn.a * .7 + worn.g * .3)) * grainScale;
  }
  // The slope between neighbouring pixels says how much relief one pixel hides.
  vec3 a = dFdx(s.n), b = dFdy(s.n);
  float r2 = s.rough * s.rough;
  s.rough = sqrt(sqrt(min(r2 * r2 + min(ROUGH_STEADY * (dot(a, a) + dot(b, b)), .18), 1.)));
  // The desk ends as it was, because the real page lies on the same desk.
  if (kind == WOOD) { s.rough = mix(s.rough, .6, settle); s.gloss = mix(s.gloss, .04, settle); }
}
`
