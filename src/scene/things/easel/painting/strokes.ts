import type { Brush, Stroke } from './brush'
import type { Spot } from './path'

/** Paints strokes that are written down one on each line: how wide it is, which paint, how
 * dry the brush is, and then the spots that it goes through. */
export function strokes(brush: Brush, all: string) {
  for (const row of all.trim().split('\n')) brush.stroke(read(row))
}

function read(row: string): Stroke {
  const [wide, paint, dry, ...spots] = row.trim().split(/ +/)
  const line = spots.map((spot) => spot.split(',').map(Number) as Spot)
  return { line, wide: Number(wide), paint, dry: Number(dry) }
}
