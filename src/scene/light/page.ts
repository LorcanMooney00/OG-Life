/** Light the open pages throw back into their own shadows. */
const BOUNCE = [0.36, 0.29, 0.215]
/** The warmth of light that came through a leaf, once the lamp itself is pale. */
const THROUGH = [0.05, -0.005, -0.07]

const glsl = (colour: number[]) =>
  `vec3(${colour.map((n) => n.toFixed(3)).join()})`

/** What a shadow looks like on paper, on a drawn page and on the real one. */
export const page = `
bool isPage(){ return kind == PAPER || kind == WINDOW || kind == EDGES; }

// What a page gets besides the lamp and the room: nothing at all in full light.
vec3 bounce(float toLamp, float lit, float falloff){
  if (!isPage()) return vec3(0);
  vec3 back = ${glsl(BOUNCE)} * mix(.5, (1. - lit) * max(toLamp, .5), smoothstep(0., SCATTER_SOFT, toLamp));
  return (back + ${glsl(THROUGH)} * seeped * settle * settle * max(toLamp, 0.)) * falloff;
}

// Only the shadow, to go over the real page.
vec4 overPage(vec3 bounced, float lit, float ao){
  vec3 seen = pow((.28 + .72 * lit + bounced) * mix(.72, 1., ao), vec3(1. / 2.2));
  float veil = 1. - seen.b;
  // Tint the page's own colour, found in the corner of a blank sheet. Adding
  // the same warmth to every page turned dark ones brown.
  vec4 shadow = vec4(max(seen - (1. - veil), 0.) * texture(art, vec2(0)).rgb, veil);
  // So soft an edge would show every step from one shade to the next, unless
  // each dot rounds its own way. Where there is no shadow nothing is added.
  vec4 grit = vec4(noise(gl_FragCoord.xy + 7.), noise(gl_FragCoord.yx + 31.), noise(gl_FragCoord.xy + 53.), noise(gl_FragCoord.yx + 97.)) - .5;
  return max(shadow + grit * min(veil, 1. / 255.), 0.);
}
`
