import { rich } from '../light/rich'

/** What is only worked out dot by dot: the room as a surface mirrors it, and how a light
 * becomes a colour of the screen. */
export const shown = `${rich}
uniform sampler2D surroundings;
uniform vec3 dusk; // How much of the light of the room there is yet.

// From a colour of the screen to its light, and back.
vec3 linear(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 screen(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }

// The room behind the reader as a surface shows it that shines along r, from 0, almost a
// mirror, to 1, which is all the soft light on something dull. The picture has four of
// them one under the other, rougher and rougher.
vec3 around(vec3 r, vec3 p, float rough){
  vec2 to = vec2(atan(r.x, r.z) * .1591549 + .5, clamp(acos(clamp(r.y, -1., 1.)) * .3183099, .004, .996));
  float level = clamp(rough, 0., 1.) * 3., low = min(floor(level), 2.);
  vec3 c = mix(textureLod(surroundings, vec2(to.x, (to.y + low) * .25), 0.).rgb,
    textureLod(surroundings, vec2(to.x, (to.y + low + 1.) * .25), 0.).rgb, level - low);
  return 12. * c * c * c;
}

// Different at every dot and without a direction, to hide the steps of the screen. In the
// evening they are large to the eye, and any pattern in here would show as fine lines.
float speck(vec2 p){
  vec3 q = fract(p.xyx * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec4 shown(vec3 c){
  c *= dusk;
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  float grain = speck(gl_FragCoord.xy) - speck(gl_FragCoord.xy + 1.);
  return vec4(rich(screen(c)) + grain / 255., 1);
}
`
