import type { Picture, Week } from '../../lib/bricks/pictures'
import type { Stone } from '../../lib/bricks/stones'
import { branch } from './branch'
import { frame, type Size } from './frame'
import { lake, lanterns } from './lake'
import type { Brick } from './pieces'
import { pond } from './pond'
import { robin } from './robin'

/** What is built. Two with the same `kind` are made of the same bricks. */
export type Design = { kind: string; make: () => Brick[] }

export const board = (size: Size): Design => ({
  kind: 'frame ' + size,
  make: () => frame(size),
})

/** The stones of whoever built a picture, by how far up that is. */
function stonesIn({ parts, stones }: Picture) {
  return (share: number) => {
    let up = 0
    const i = parts.findIndex(({ size }) => (up += size) > share)
    // Further up there is nothing to see yet.
    return stones[i] ?? stones.at(-1) ?? ['emerald']
  }
}
const kindOf = ({ parts, stones }: Picture) =>
  JSON.stringify([parts.map(({ size }) => size), stones])

export const today = (day: Picture): Design => ({
  kind: kindOf(day),
  make: () => branch(stonesIn(day)),
})
/** The lake, and the lanterns on it. */
export const week = ({ lake: view, number }: Week): Design[] => [
  { kind: number + kindOf(view), make: () => lake(stonesIn(view), number) },
  { kind: 'lanterns', make: lanterns },
]
/** One's own is another one for each stone. */
export const own = (stone: Stone): Design => ({
  kind: stone,
  make: stone === 'ruby' ? robin : pond,
})
