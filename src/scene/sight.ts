import type { Matrix } from './geometry'
import type { Renderer } from './renderer'

/** From where to where something goes, across and up. */
export type Extent = Record<'left' | 'right' | 'low' | 'high', number>

/** How far down the shadow of the crown falls until it is on the wall behind the shelves,
 * soft edge and all, for a `k` of 1. None goes further than that, down or to the right. */
const REACH = 240

/**
 * Whether any of it is in the picture once it is moved by `model`, or near enough for its
 * shadow, which comes from the left and from above. All of this is on that wall, as one sees
 * more of it than of anything before it.
 */
export function matters(
  { eye, width, height }: Pick<Renderer, 'eye' | 'width' | 'height'>,
  model: Matrix,
  { k, rear }: { k: number; rear: number },
  { left, right, low, high }: Extent,
) {
  const [x, y, z] = [model[12], model[13], model[14]]
  const far = (eye - rear - z) / eye
  const [w, h] = [(width / 2) * far, (height / 2) * far]
  return (
    left + x < w &&
    right + x > -w - REACH * k &&
    low + y < h + REACH * k &&
    high + y > -h
  )
}
