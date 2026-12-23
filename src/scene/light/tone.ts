export const tone = `
// From linear light to the screen. At \`settle\` 1 this must leave paper exactly
// the colour of the real page, or the join shows when the canvas fades.
vec3 grade(vec3 c){
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  return pow(max(c, 0.), vec3(1. / 2.2));
}
`
