import type { Program } from '../program'
import { bindDaylight, daylight } from './daylight'
import { bindGlow, glow } from './glow'
import { bindLamp, lamp } from './lamp'
import { lookIn } from './looks'
import type { Side } from './fold'
import type { Plan } from './plan'
import { bindShade, shade } from './shade'
import { bindSky, sky } from './sky'

const parts = [bindLamp, bindSky, bindShade, bindDaylight, bindGlow]

/** Hands a shader all of the light on one of the walls, and what keeps it off. */
export function bindLight(
  gl: WebGL2RenderingContext,
  program: Program,
  plan: Plan,
  side: Side,
) {
  for (const bind of parts) bind(gl, program, plan, side)
  gl.uniform1f(program.at('lively'), lookIn(plan).lively)
}

/**
 * What the shader of anything in the room can ask about the light, at each dot or only at
 * the corners of its triangles. Where that is 1, a surface is shown in just the colour
 * that it has.
 */
export const light = `
uniform vec3 viewer; // Where the reader's eyes are.
uniform vec3 ahead;  // Which way they look.
uniform float fine;  // The size of a dot, for each unit that it is away.
uniform float lively;

// How far ahead of them something is, which is what its size on the screen goes by.
float away(vec3 p){ return dot(p - viewer, ahead); }
// How far a dot goes there on a wall, across and up. Whoever looks along the wall has more of
// it in one.
vec2 dotOn(vec3 p){
  vec3 to = p - viewer;
  float along_ = ahead.x / min(to.z, -1.);
  return fine * away(p) * vec2(abs(ahead.z + to.x * along_), length(vec2(1, to.y * along_)));
}

${lamp}${sky}${shade}${daylight}${glow}
// The light on a spot that faces that way, with so much of the lamp in sight, and so open
// to the room and to the floor. The window's is apart, as nothing else has edges.
vec3 steady(vec3 p, vec3 n, float seen, vec2 open){
  return lamplit(p, n) * seen + soft(p, n, open) + glowing(p, n);
}
// All of it.
vec3 lit(vec3 p, vec3 n, float seen, vec2 open){
  return steady(p, n, seen, open) + sunny(p, n);
}
vec3 lit(vec3 p, vec3 n, float seen, float open){ return lit(p, n, seen, vec2(open)); }
// The same for something that is read. It changes less there from one end to the other, and
// has no colour, so that paper-white stays white and black stays black.
vec3 calm(vec3 light){ return vec3(mix(1., dot(light, vec3(.2126, .7152, .0722)), lively)); }
`
