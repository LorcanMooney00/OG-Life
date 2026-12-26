import type { Program } from '../program'
import { bindDaylight, daylight } from './daylight'
import { bindGlow, glow } from './glow'
import { bindLamp, lamp } from './lamp'
import { lookIn } from './looks'
import type { Plan } from './plan'
import { bindShade, shade } from './shade'
import { bindSky, sky } from './sky'

const parts = [bindLamp, bindSky, bindShade, bindDaylight, bindGlow]

/** Hands a shader all of the light, and what keeps it off. */
export function bindLight(
  gl: WebGL2RenderingContext,
  program: Program,
  plan: Plan,
) {
  for (const bind of parts) bind(gl, program, plan)
  gl.uniform1f(program.at('lively'), lookIn(plan).lively)
}

/**
 * What the shader of anything in the room can ask about the light. Where that is 1, a
 * surface is shown in just the colour that it has.
 */
export const light = `
uniform vec3 viewer; // Where the reader's eyes are.
uniform sampler2D surroundings;
uniform float lively;

// From a colour of the screen to its light, and back.
vec3 linear(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 screen(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
${lamp}${sky}${shade}${daylight}${glow}
// All the light on a spot that faces that way, with so much of the lamp in sight, and so
// open to the room and to the floor.
vec3 lit(vec3 p, vec3 n, float seen, vec2 open){
  return lamplit(p, n) * seen + soft(p, n, open) + sunny(p, n) + glowing(p, n);
}
vec3 lit(vec3 p, vec3 n, float seen, float open){ return lit(p, n, seen, vec2(open)); }
// The same for something that is read. It changes less there from one end to the other, and
// has no colour, so that paper-white stays white and black stays black.
vec3 calm(vec3 light){ return vec3(mix(1., dot(light, vec3(.2126, .7152, .0722)), lively)); }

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
  c = mix(c, 1. - exp(-(c - .9) / .1) * .1, step(.9, c));
  float grain = speck(gl_FragCoord.xy) - speck(gl_FragCoord.xy + 1.);
  return vec4(screen(c) + grain / 255., 1);
}
`
