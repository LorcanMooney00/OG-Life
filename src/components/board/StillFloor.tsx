import { BLOCK, TIMES, blockAt } from '../../scene/room/parquet'
import { EDGES } from '../../scene/room/inlay'
import { ROUND } from './stillBeyond'

/** How far from the wall the reader stands, in blocks' widths. They may be closer, or further
 * away, but only the blocks at their feet show that. */
const AWAY = 44
/** So many blocks there are to either side, and they come so far to the reader. */
const EACH = 5 * ROUND
const LONG = 36
/** The skirting stands so far out from the wall. */
const SKIRTING = 20
const [oak, maple, band, field] = EDGES.map((at) => (at + SKIRTING) / BLOCK)

/** Where one sees a spot of the floor that is so many widths to the side, and so far from the
 * wall, where the foot of that is as far under the eyes of the reader as 1. */
function seen(x: number, z: number) {
  const larger = AWAY / (AWAY - z)
  return `${+(x * larger).toFixed(3)} ${+larger.toFixed(4)}`
}
const sheet = (left: number, right: number, back: number, front: number) =>
  `M${seen(left, back)}L${seen(right, back)}L${seen(right, front)}L${seen(left, front)}z`
const strip = (back: number, front: number) =>
  sheet(-2 * EACH, 2 * EACH, back, front)

/** The blocks that lie along the wall, those that lie across, and a few that are darker. */
const [along, across, darker]: string[][] = [[], [], []]
for (let z = -TIMES; z < LONG; z++)
  for (let x = -EACH; x < EACH; x++) {
    const { from, lies } = blockAt(x, z)
    if (from[0] !== x || from[1] !== z) continue
    const [wide, deep] = lies ? [TIMES, 1] : [1, TIMES]
    if (z + deep <= field) continue
    const block = sheet(x, x + wide, Math.max(z, field), z + deep)
    ;(lies ? along : across).push(block)
    if ((7 * z + 3 * (((x % ROUND) + ROUND) % ROUND)) % 5 === 2)
      darker.push(block)
  }
const shapes = {
  along: along.join(''),
  across: across.join(''),
  darker: darker.join(''),
  maple: strip(oak, maple) + strip(band, field),
  band: strip(maple, band),
}

/** The parquet and its border in the pictures of the room. How they lie there is up to
 * `stillAt`. */
export function StillFloor() {
  return (
    <svg className="still-floor">
      <g>
        {Object.entries(shapes).map(([name, d]) => (
          <path key={name} className={'still-' + name} d={d} />
        ))}
      </g>
    </svg>
  )
}
