/** How far from the middle of the ball snow can get, just inside the glass. */
export const ROOM = 90

/**
 * Where a flake is, worked out from nothing but how far the snow has come. Each
 * has a column of its own that it sinks in, over and over again, and a way of
 * its own to stray from it. `flakes.ts` says where those are.
 */
export const drift = `
uniform vec3 snow; // How far it has sunk and drifted, and how stirred up it is.

struct Flake { vec3 at; float size, shine, warm; };

// \`from\` is across, how far down it starts, and to the front. \`own\` is where it
// is in its swing, how quick it is, and how bright. It lands at \`low\`.
Flake drift(vec3 from, vec3 own, float low){
  float room = ${ROOM.toFixed(1)}, top = sqrt(room * room - dot(from.xz, from.xz));
  float down = fract(from.y + snow.x * own.y / (top - low)), wild = snow.z;
  vec3 at = vec3(from.x, mix(top, low, down), from.z);
  float swing = own.x + snow.y * (.55 + .9 * own.y) + at.y * .05;
  at += (1.5 + 8.5 * wild) * vec3(sin(swing), wild * .7 * sin(swing * 1.31 + own.x * 5.), .4 * cos(swing * .83));
  at *= room / max(room, length(at));
  // It comes out of nothing under the glass, and melts into the snow it lands on.
  float size = smoothstep(0., .1, down) * smoothstep(1., .94, down);
  // Warm in front of the cabin, and some are hardly there.
  vec3 off = (at - vec3(0, -20, 34)) / vec3(44, 24, 40);
  float warm = exp(-dot(off, off) * 1.6), faint = .22 + .78 * own.z * own.z * own.z;
  return Flake(at, size, mix(faint, 1., warm), warm);
}
`
