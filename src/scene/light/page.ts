/** What a shadow looks like on paper, on a drawn page and on the real one. */
export const page = `
bool isPage(){ return kind == PAPER || kind == WINDOW || kind == EDGES; }

// Open pages bounce light back into their own shadows.
vec3 bounce(float toLamp, float lit, float falloff){
  if (!isPage()) return vec3(0);
  return vec3(.36, .29, .215) * mix(.5, (1. - lit) * max(toLamp, .5), smoothstep(0., SCATTER_SOFT, toLamp)) * falloff;
}

// Only the shadow, to go over the real page.
vec4 overPage(vec3 bounced, float lit, float ao){
  vec3 seen = pow((.28 + .72 * lit + bounced) * mix(.72, 1., ao), vec3(1. / 2.2));
  float veil = 1. - seen.b;
  // Tint the page's own colour, found in the corner of a blank sheet. Adding
  // the same warmth to every page turned dark ones brown.
  return vec4(max(seen - (1. - veil), 0.) * texture(art, vec2(0)).rgb, veil);
}
`
