/**
 * How snow falls in a ball that is `ROOM` large, worked out for each corner of
 * each flake from nothing but the time. `flakes.ts` makes them: their column and
 * where in it they start, and how each has its own way of going down.
 */
const ROOM = 90
/** Nothing in the ball is over the first of these, or behind the second, from its
 * middle. The snow is in front of all of it or behind, and never in the cabin. */
export const LAYERS = [0.97, -0.8].map((n) => n * 95)

export const drift = `
uniform vec4 snow; // How far it has fallen, drifted and is stirred up, and 1 if it is snow.

struct Flake { vec3 at; float shine; };

Flake drift(vec3 start, vec3 own, vec2 corner){
  float room = ${ROOM.toFixed(1)}, top = sqrt(room * room - dot(start.xz, start.xz));
  float low = -40. - 15. * smoothstep(12., 66., start.z), wild = snow.z;
  float down = fract(start.y + snow.x * own.y / (top - low));
  float y = mix(top, low, down), turn = own.x + snow.y * (.6 + own.z) + y * .06;
  vec3 at = vec3(start.x, y, start.z) + (1.6 + 6. * wild) * vec3(sin(turn), 0, cos(turn * .8 + own.z * 6.));
  at *= min(1., room / length(at));
  // It gets smaller as it comes down on the snow, and is small at first.
  float size = smoothstep(0., .08, down) * smoothstep(1., .95, down);
  // Warm in front of the cabin, and else some are fainter than others.
  vec3 off = (at - vec3(0, -20, 34)) / vec3(44, 24, 40);
  float warm = exp(-dot(off, off) * 1.6), faint = .3 + .7 * own.z * own.z;
  return Flake(at + vec3(corner * size, 0), mix(faint, 2., warm));
}
`

/** The two layers are flat, so that whatever hides snow can be found out once. */
export const layered = `
float layer(vec4 camera[4], float middle, float size, float z){
  float at = middle + size * (z > 0. ? ${LAYERS[0].toFixed(2)} : ${LAYERS[1].toFixed(2)});
  vec4 p = camera[2] * at + camera[3];
  return p.z / p.w;
}
`
