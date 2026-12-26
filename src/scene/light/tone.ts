// Film rather than a straight line: bright light eases off and pales, where
// clipping one colour at a time turned lamplit paper green. The curve and its
// two matrices are Stephen Hill's fit of ACES, opened up for a dark bookcase.

/** Brightness of everything. The first thing to turn if other lights change. */
const EXPOSURE = 0.86
/** Strength of colour. Below 1.1 gold foil starts to look like cream paint. */
const SATURATION = 1.1
/** How open the shadows are. True ACES is 0.025, which sinks wood and dark cloth. */
const TOE = 0.25
/** Where red, green and blue level off. Higher brightens paper and gold, but
 * leaves less room for more light. */
const REACH = [1.36, 1.32, 1.12]
/** The whitest anything gets: the lamp's cream, so gold never glints green. */
const WHITE = [1, 0.935, 0.84]

const INPUT = [
  [0.59719, 0.35458, 0.04823],
  [0.076, 0.90834, 0.01566],
  [0.0284, 0.13383, 0.83777],
]
const OUTPUT = [
  [1.60475, -0.53108, -0.07367],
  [-0.10208, 1.10813, -0.00605],
  [-0.00327, -0.07276, 1.07602],
]
const LUMA = [0.2126, 0.7152, 0.0722]

// Exposure, reach and saturation are folded into the two matrices here, so no
// pixel pays for them. The shader gets each as three dot products.
const times = (colour: string, rows: number[][]) =>
  `vec3(${rows.map((row) => `dot(${colour}, vec3(${row.map((n) => n.toFixed(6))}))`)})`
const toFilm = INPUT.map((row, i) => row.map((n) => (n * EXPOSURE) / REACH[i]))
const grey = REACH.map((_, j) =>
  OUTPUT.reduce((sum, row, i) => sum + LUMA[i] * row[j], 0),
)
const toScreen = OUTPUT.map((row) =>
  row.map((n, j) => REACH[j] * (grey[j] + (n - grey[j]) * SATURATION)),
)

export const tone = `
uniform float apart; // From 0 at the shelf to 1 for a reader who sees all of it on the wall.

// Linear light as film would keep it.
vec3 aces(vec3 c){
  vec3 v = ${times('c', toFilm)};
  v = v * (v + ${TOE.toFixed(4)}) / (v * (.983729 * v + .432951) + .238081);
  return min(${times('v', toScreen)}, vec3(${WHITE}));
}

// From linear light to the screen. At \`settle\` 1 this must leave paper exactly
// the colour of the real page, or the join shows when the canvas fades. At
// \`apart\` 1 the bookcase is as plain as the wall and the board next to it.
vec3 grade(vec3 c){
  // The shelf needs only film and the page only the plain curve. Laid out like
  // this the other is really skipped; one mix at the end works out both.
  float plainly = max(settle, apart);
  if (plainly <= 0.) c = aces(c);
  else {
    vec3 plain = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
    if (plainly < 1.) c = mix(aces(c), plain, plainly);
    else c = plain;
  }
  return pow(max(c, 0.), vec3(1. / 2.2));
}
`
