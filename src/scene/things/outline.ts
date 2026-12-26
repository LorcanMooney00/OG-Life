import { curve } from './shapes'

/** Half of what a lathe turns, seen from the side, from its foot up. */
export type Outline = [wide: number, high: number][]

/** The outline through all of these, without corners. */
export const smooth = (points: Outline, steps = 4) =>
  curve(
    points.map(([wide, high]) => [wide, high, 0]),
    steps,
  ).map(([wide, high]): [number, number] => [wide, high])
