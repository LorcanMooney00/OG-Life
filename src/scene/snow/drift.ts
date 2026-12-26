/** How far from the middle of the ball snow can get, just inside the glass. */
export const ROOM = 91

/**
 * Where a flake is, worked out from nothing but how far the snow has come. Each
 * has a column of its own that it sinks in, over and over again, and a way of
 * its own to stray from it. `flakes.ts` says where those are.
 */
export const drift = `
uniform vec3 snow; // How far it has sunk and drifted, and how stirred up it is.
uniform vec3 rest; // No flake sets off between the first two of these, and how clear the others are.

struct Flake { vec3 at; float size, shine, warm; };

// How far a spot is under the roof of the cabin, or beside or before it, from 0
// to 1.
float indoors(vec3 at){
  float aside = abs(at.x + 2.);
  return smoothstep(-3., 6., 45. - .87 * aside - at.y) * (1. - smoothstep(37., 43., aside));
}

// \`from\` is across, how far down it starts, and to the front. \`own\` is where it
// is in its swing, how quick it is, and how bright. It lands at \`low\`, or on the
// roof if that \`isShort\`.
Flake drift(vec3 from, vec3 own, float low, bool isShort){
  float room = ${ROOM.toFixed(1)}, top = sqrt(room * room - dot(from.xz, from.xz));
  float way = (top - low) / own.y, times = from.y + snow.x / way, wild = snow.z;
  float down = fract(times), began = (floor(times) - from.y) * way;
  vec3 at = vec3(from.x, mix(top, low, down), from.z);
  float swing = own.x + snow.y * (.55 + .9 * own.y) + at.y * .05;
  at += (2.1 + 7.9 * wild) * vec3(sin(swing), wild * .7 * sin(swing * 1.31 + own.x * 5.), .4 * cos(swing * .83));
  at *= room / max(room, length(at));
  // It comes out of nothing under the glass, and melts into what it lands on.
  float size = smoothstep(0., .05, down) * (1. - smoothstep(.94, 1., down));
  size *= 1. - smoothstep(83., 90., length(at.xy));
  if (isShort) size *= 1. - indoors(at);
  if (began > rest.x && began < rest.y) size = 0.;
  // Warm in front of the cabin, and some are hardly there.
  vec3 off = (at - vec3(0, -20, 34)) / vec3(44, 24, 40);
  float warm = exp(-dot(off, off) * 1.6), faint = .22 + .78 * own.z * own.z * own.z;
  return Flake(at, size, mix(faint, 1., warm) * rest.z, warm);
}
`
