import { isChristmas } from '../../lib/season'
import type { Program } from '../program'
import type { Plan } from './plan'
import { poolFor } from './pool'
import { CORNICE } from './wainscot'

// What only the ceiling has of the light. The lamp of the room hangs so high, and by day even
// higher than the ceiling, that it would give that nothing: so here it hangs under it, and the
// light of the windows comes in under it too. All of the rest of the room is lit without this.

/** All sizes are for a `k` of 1. */
type Mood = {
  /** Where the light comes from: so far from the wall with the board, under the ceiling, and
   * from the wall with the books. */
  from: number[]
  /** How far from there it goes until half of it is left, and what is left of it in the end. */
  goes: number
  least: number
  /** What it gives plain plaster right there, and what comes up from the floor and the walls
   * everywhere. */
  beam: number[]
  room: number[]
  /** How large the light is, which is how far it gets around a moulding, how much of the
   * difference between its two sides shows, and how dark the shadow is beside it. */
  wraps: number
  shows: number
  shadow: number
  /** What the fairy lights and candles give it, right over the bookcase. */
  shelf: number[]
}

const MOODS: Record<'light' | 'dark', Mood> = {
  // The windows are behind the reader, on the right of whoever stands before the board. They
  // are nearer to one wall than to the other, or all ribs would look the same.
  light: {
    ...{ from: [2300, 1500, 5200], goes: 3400, least: 0.1 },
    ...{ beam: [0.86, 0.885, 0.92], room: [0.4, 0.367, 0.34] },
    ...{ wraps: 0.24, shows: 0.9, shadow: 0.5, shelf: [0.02, 0.012, 0.006] },
  },
  dark: {
    ...{ from: [1800, 620, 1800], goes: 1250, least: 0.08 },
    ...{ beam: [1.42, 1.075, 0.755], room: [0.4, 0.299, 0.213] },
    ...{ wraps: 0.35, shows: 0.85, shadow: 0.52, shelf: [0.33, 0.2, 0.105] },
  },
}

/** How much of the light over the bookcase is left when there are only candles on it. */
const CANDLES = 0.45

/** Hands the shader of the ceiling what `ceilingLight` needs. */
export function bindCeilingLight(
  gl: WebGL2RenderingContext,
  at: Program['at'],
  plan: Plan,
) {
  const { board, bookcase, corner, wall, ceiling, k, isDark } = plan
  const mood = MOODS[isDark ? 'dark' : 'light']
  const { from, goes, least, wraps, shows, shadow } = mood
  // As far off as the lamp is for the rest of the room.
  const wide = poolFor(board.right - corner, k)
  const source = [corner - from[0] * wide, ceiling - from[1] * k]
  gl.uniform3f(at('source'), source[0], source[1], wall + from[2] * wide)
  gl.uniform2f(at('fades'), 1 / (goes * wide), least)
  gl.uniform3f(at('moulds'), wraps, shows, shadow)
  gl.uniform2f(at('cornice'), CORNICE.at(-1)![1] * k, k)
  gl.uniform3fv(at('beam'), mood.beam)
  gl.uniform3fv(at('room'), mood.room)
  const part = isChristmas(new Date()) ? 1 : CANDLES
  gl.uniform3fv(
    at('shelf'),
    mood.shelf.map((n) => n * part),
  )
  const { left, right, top, front } = bookcase
  // The higher the ceiling is over it, the wider that light is.
  const up = Math.max(ceiling - top, 200 * k)
  gl.uniform4f(at('shelfAt'), left, right, front, 1 / (0.9 * up))
}

/** For every dot. It goes on from `plasterwork`, which has to come before it. */
export const ceilingLight = `
uniform vec3 source;            // Where the light comes from.
uniform vec2 fades;             // One by how far it goes, and what is left far from there.
uniform vec3 beam, room, shelf; // As in \`MOODS\`.
uniform vec3 moulds;            // How far it gets around, how much shows, and the shadow.
uniform vec2 cornice;           // How far that stands out from the walls, and \`k\`.
uniform vec4 shelfAt; // The left, the right and the front of the bookcase, and one by how far
                      // its light goes.

// How much of the light something keeps off that is so far away: 1 right at it, and hardly any
// beyond \`reach\`.
vec2 closeBy(vec2 far, vec2 reach){ return 1. - far * inversesqrt(far * far + reach * reach); }
// All of the light on the plaster there, which is a spot from \`metAt\`.
vec3 onCeiling(vec4 met, Plasterwork work){
  vec3 p = met.xyz;
  vec3 to = source - p, way = normalize(to), n = normalize(vec3(work.slope.x, -1, work.slope.y));
  // Flat plaster gets just what there is, and a slope more of it or less.
  float there = dot(to.xz, to.xz) * fades.x * fades.x;
  there = mix(fades.y, 1., 1. / (1. + there));
  float turned = max(dot(n, way) + moulds.x, 0.) / (moulds.x - way.y);
  float lamp = there * mix(1., turned, moulds.y) * (1. - moulds.z * met.w * (1. - between(p, way))) * mix(1., work.open, .3);

  // How far it is from the cornice on each of the two walls.
  vec2 off = max(vec2(abs(p.x - meets.x), p.z - corner.y) - cornice.x, 0.), dot_ = dotUp(p);
  // A fine dark line right beside it, and a wide soft shade.
  vec2 line = 1. - .58 * closeBy(off, 11. * cornice.y + dot_);
  vec2 near = closeBy(off, vec2(420. * cornice.y)), shut = 1. - .38 * near;
  float left = line.x * line.y * shut.x * shut.y;

  // The fairy lights are all along the bookcase, and under its top.
  vec2 aside = vec2(max(max(shelfAt.x - p.x, p.x - shelfAt.y), 0.), p.z - shelfAt.z) * shelfAt.w;
  float glows = 1. / (1. + dot(aside, aside));

  vec3 light = beam * lamp + room * work.open + shelf * (glows * glows * work.open);
  // What is thrown back by the walls has the colour of those.
  return light * left * mix(vec3(1), vec3(1, .86, .84), max(near.x, near.y));
}`
