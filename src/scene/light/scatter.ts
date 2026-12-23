export const scatter = `
// Light that goes into a material and comes out somewhere else. \`beam\` is the
// lamp's colour and strength here, and \`toLamp\` is negative on the far side.
vec3 scatter(Surface s, vec3 v, vec3 beam, float toLamp, float lit){
  // Light glows through a lifted sheet.
  if (kind == PAPER) return s.base * vec3(1., .8, .55) * beam * max(-toLamp, 0.) * .42;
  return vec3(0);
}
`
