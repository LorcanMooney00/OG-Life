export const rim = `
// A window across the room: to the right, fairly high and a little behind. It has
// the warm colour of the one the gilding shows: any cooler and it looks like frost.
const vec3 rimFrom = vec3(.701, .661, -.270);
const vec3 rimTint = vec3(1., .84, .65);
// How much of it each material shows. Wood and page edges show none, and more
// on leather than this draws a pale line round the cover.
const float rimLeather = .28, rimPlain = .3, rimBrass = 1., rimPaper = .4;

// A thin edge of light from behind, so a shape stands off what is behind it.
vec3 rim(Surface s, vec3 v, float lit, float falloff, float ao){
  float much = kind == LEATHER ? rimLeather : kind == PLAIN ? rimPlain : kind == BRASS ? rimBrass : kind == PAPER ? rimPaper : 0.;
  much *= 1. - settle;
  if (much == 0.) return vec3(0);

  // Round shapes catch it where they turn away, sharp edges all along. A flat
  // face turns as one and would flare all over, so it is left out.
  vec3 n = mix(s.flat_, s.n, .4), dx = dFdx(at), dy = dFdy(at);
  float round_ = 1., sharp = 0.;
  bool cover = kind == LEATHER && !isSpine();
  if (kind == LEATHER) {
    // Leather rolls over the top of a book and the far edge of its cover, where
    // the meshes simply stop.
    vec2 pixel = vec2(length(dx), length(dy)), slope = vec2(dFdx(st.x), dFdy(st.y));
    vec2 roll = vec2(1. - st.x, st.y) / max(abs(slope), 1e-6) * pixel;
    roll = 1. - clamp((roll - (cover ? 1.5 : 0.)) / (2. + 1.5 * pixel), 0., 1.);
    if (cover) round_ = 0.; else roll.x = 0.;
    n += 2. * (dx / pixel.x * sign(slope.x) * roll.x - dy / pixel.y * sign(slope.y) * roll.y);
    sharp = max(roll.x, roll.y);
    sharp *= sharp * (.6 + .8 * s.height);
  } else if (kind != PAPER) {
    float bend = length(fwidth(s.flat_)) / length(abs(dx) + abs(dy));
    round_ = smoothstep(.002, .008, bend);
    sharp = smoothstep(.05, .2, bend);
  }
  n = normalize(n);
  float turn = 1. - max(dot(n, v), 0.);
  float edge = max(sharp * turn, round_ * turn * turn * turn * turn) * max(dot(n, rimFrom), 0.);
  // A side too thin for the screen would show up as dots along the outline. The
  // edge of a cover is that thin long before it faces away.
  edge *= smoothstep(-.12, -.04, dot(s.flat_, v) - (cover ? .28 : 0.));
  // In the row the next book stands in the way, so only the top is lit. A book
  // is out of the row once it is lifted, or down on the desk behind the shelf.
  float row = 1. - max(max(shelter, warmth), smoothstep(.05, .14, -at.z / pool.z));
  edge *= 1. - .75 * row * smoothstep(.02, .16, st.y);
  // Leather has some shine of its own. Paper mostly passes on its own colour.
  vec3 seen = mix(sqrt(s.base), vec3(1), kind == PAPER ? .15 : .5);
  return rimTint * seen * edge * much * ao;
}
`
