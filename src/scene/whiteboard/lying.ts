import type { Program } from '../program'
import type { Plan } from '../room/plan'
import { LEDGE } from './ledge'

/** What there can be on the ledge. The cap is the one of the blue pen. */
export type Name = 'blue' | 'cap' | 'green' | 'red' | 'eraser' | 'black'

/** Something on the ledge, and how it gets in the way of light: like a round bar that
 * lies there, or like a block, which goes `flat` further to the front and back. */
export type Lying = {
  name: Name
  /** Its middle: across the room, and from the enamel to the reader. */
  x: number
  z: number
  /** How it is turned, in degrees. The more it is, the further back is its right end. */
  turn: number
  /** Half its length, half its thickness in the middle, and how much more that is for
   * each step along it. */
  half: number
  thick: number
  wider: number
  flat: number
}

/** Where each of them is from the middle of what is written with it, how far out, and
 * how it is turned. Nobody lays them down in a row. */
const places: Record<Name, [across: number, z: number, turn: number]> = {
  blue: [-21, 24, -4],
  cap: [37, 23, 19],
  green: [-88, 27, 4],
  red: [3, 23, 175],
  eraser: [94, 25, -3],
  black: [0, 25, 8],
}
type Shape = Pick<Lying, 'half' | 'thick' | 'wider' | 'flat'>
// All of them rest on the ledge with their two thickest places.
const capped = { half: 40, thick: 6.33, wider: 0.0338, flat: 0 }
export const shapes: Record<Name, Shape> = {
  blue: { half: 33.7, thick: 5.54, wider: 0.0136, flat: 0 },
  cap: { half: 15.5, thick: 6.39, wider: -0.0228, flat: 0 },
  green: capped,
  red: capped,
  eraser: { half: 37.5, thick: 9, wider: 0, flat: 4 },
  black: capped,
}

/** All that is on the ledge: a pen under what is written with it. The red one is for
 * what is overdue. It lies beside the green one, with the eraser. */
export function lyingOn({ board, pens }: Plan): Lying[] {
  const { blue, green, black } = pens
  const home = green ?? (board.left + board.right) / 2
  const from: Record<Name, number | undefined> = {
    ...{ blue, cap: blue },
    ...{ green, red: home, eraser: home },
    black,
  }
  return (Object.keys(places) as Name[]).flatMap((name) => {
    const at = from[name]
    if (at === undefined) return []
    const [across, z, turn] = places[name]
    return [{ name, x: at + across, z, turn, ...shapes[name] }]
  })
}

const MOST = Object.keys(places).length

/** Tells a shader about them, which has `lying` in it. */
export function bindLying(
  gl: WebGL2RenderingContext,
  { at }: Program,
  plan: Plan,
) {
  const { front, foot } = plan.board
  const [bars, bends] = [new Float32Array(4 * MOST), new Float32Array(4 * MOST)]
  lyingOn(plan).forEach(({ x, z, turn, half, thick, wider, flat }, i) => {
    const a = (turn * Math.PI) / 180
    bars.set([x, front + z, half, thick], 4 * i)
    bends.set([Math.cos(a), Math.sin(a), wider, flat], 4 * i)
  })
  gl.uniform4fv(at('bars'), bars)
  gl.uniform4fv(at('bends'), bends)
  gl.uniform1f(at('ledge'), foot + LEDGE.top)
}

/**
 * The shade of what lies on the ledge, for a shader that begins with the light of the
 * room. For a spot on the ledge or on the frame behind it that faces `n`, `among` says
 * how open it still is to the room (x), and how much of the lamp it sees (y).
 */
export const lying = `
uniform vec4 bars[${MOST}];  // The middle of each, across and to the front, half its length and its thickness.
uniform vec4 bends[${MOST}]; // Which way it lies, how much thicker it gets along it, and how flat it is.
uniform float ledge;     // How high up they lie.

// The same as seen from something that is turned that way: along it, up, and across it.
vec3 along(vec3 v, vec2 turn){ return vec3(v.x * turn.x - v.z * turn.y, v.y, v.x * turn.y + v.z * turn.x); }

vec2 among(vec3 p, vec3 n, vec3 way){
  vec2 left = vec2(1);
  float least = max(.5, fine * (viewer.z - p.z));
  for (int i = 0; i < ${MOST}; i++) {
    vec4 bar = bars[i], bend = bends[i];
    // There is no pen of a colour that nothing is written in.
    if (bar.z <= 0.) continue;
    vec3 d = along(p - vec3(bar.x, ledge, bar.y), bend.xy);
    vec3 face = along(n, bend.xy), ray = along(way, bend.xy);
    float r = bar.w + bend.z * clamp(d.x, -bar.z, bar.z), up = r - d.y;
    // Of the room it takes away as much as its size makes at that distance.
    vec2 to = vec2(up, clamp(d.z, -bend.w, bend.w) - d.z);
    float away = dot(to, to) + .01;
    vec2 ends = vec2(bar.z, -bar.z) - d.x;
    ends /= sqrt(ends * ends + away);
    left.x *= 1. - min(.5 * (ends.x - ends.y) * r * max(dot(face.yz, to), 0.) / away, 1.);
    // How close the way to the lamp goes past it, and how large the lamp is from there.
    to.y = clamp(d.z + ray.z * up / max(ray.y, .05), -bend.w, bend.w) - d.z;
    float t = max(dot(to, ray.yz), 0.) / dot(ray.yz, ray.yz), soft = least + .7 * LARGE * t;
    vec2 off = vec2(length(to - ray.yz * t) - r, abs(d.x + ray.x * t) - bar.z);
    off = 1. - smoothstep(vec2(-soft), vec2(soft), off);
    left.y *= 1. - off.x * off.y;
  }
  return left;
}
`
