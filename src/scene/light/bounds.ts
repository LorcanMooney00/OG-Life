import { STRIDE, type Mesh, type Point } from '../geometry'

export type Box = [low: Point, high: Point]

/** The box a shape fits in. */
export function around({ data }: Mesh): Box {
  const low: Point = [Infinity, Infinity, Infinity]
  const high: Point = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < data.length; i += STRIDE)
    for (let axis = 0; axis < 3; axis++) {
      const n = data[i + axis]
      if (n < low[axis]) low[axis] = n
      if (n > high[axis]) high[axis] = n
    }
  return [low, high]
}

/** A patch of the map, and the heights found over it. */
export class Patch {
  low = [Infinity, Infinity, Infinity]
  high = [-Infinity, -Infinity, -Infinity]
  clear() {
    this.low.fill(Infinity)
    this.high.fill(-Infinity)
  }
  add({ low, high }: Patch) {
    for (let i = 0; i < 3; i++) {
      this.low[i] = Math.min(this.low[i], low[i])
      this.high[i] = Math.max(this.high[i], high[i])
    }
  }
  /** Keeps only the ground both share. */
  trim({ low, high }: Patch) {
    for (let i = 0; i < 2; i++) {
      this.low[i] = Math.max(this.low[i], low[i])
      this.high[i] = Math.min(this.high[i], high[i])
    }
  }
  get empty() {
    return !(this.low[0] < this.high[0] && this.low[1] < this.high[1])
  }
}
