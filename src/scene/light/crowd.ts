import type { Point } from '../geometry'

// How much light things take from each other when they are close. 0 is none.
/** Corners of the bookcase, and the shelf around what stands on it. */
const CORNERS = 0.75
/** The thin dark line right where two things touch. */
const TOUCH = 0.7
/** Wood that light hardly reaches still shows, rather than going black. */
const DARKEST = 0.3

/** Something solid that light has to come round. `quiet` ones need no detail, and the
 * `near` ones all of it, as one looks at them from up close. */
export type Block = { from: Point; to: Point; quiet?: boolean; near?: boolean }
/** Its outline on the face beside it, and how it stands out from there. */
export type Print = {
  x0: number
  y0: number
  x1: number
  y1: number
  out: number
  gap: number
} & Pick<Block, 'quiet' | 'near'>

/** Directions to look in, as how far each goes to move one across or up. There are as
 * many in every quarter, one quarter after the other. */
const COUNT = 12
const QUARTER = COUNT / 4
const around = Array.from({ length: COUNT }, (_, i) => {
  const angle = ((i + 0.5) / COUNT) * 2 * Math.PI
  return { c: 1 / Math.cos(angle), s: 1 / Math.sin(angle) }
})
/** How open it is in each of them, and the same for the thin line where things touch. */
const wide = new Float64Array(COUNT)
const close = new Float64Array(COUNT)

/**
 * Looks around from a spot on a flat face, over whatever stands on it. This is asked for
 * some thousand times before the shelf can be drawn, so it makes nothing new for that.
 */
export function openness(u: number, v: number, prints: Print[], tight: number) {
  wide.fill(1)
  close.fill(1)
  for (let j = 0; j < prints.length; j++) {
    const { x0, y0, x1, y1, out, gap } = prints[j]
    const small = out < tight ? out : tight
    for (let quarter = 0; quarter < COUNT; quarter += QUARTER) {
      const isRight = around[quarter].c > 0
      const isUp = around[quarter].s > 0
      const beginsX = (isRight ? x0 : x1) - u
      const beginsY = (isUp ? y0 : y1) - v
      const endsX = (isRight ? x1 : x0) - u
      const endsY = (isUp ? y1 : y0) - v
      // All of it is behind whoever looks that way.
      if (isRight ? endsX <= 0 : endsX >= 0) continue
      if (isUp ? endsY <= 0 : endsY >= 0) continue
      for (let i = quarter; i < quarter + QUARTER; i++) {
        const { c, s } = around[i]
        const enter = Math.max(beginsX * c, beginsY * s)
        const leave = Math.min(endsX * c, endsY * s)
        if (leave <= enter) continue
        let open: number
        let snug: number
        if (enter > 0) {
          const away = enter * enter
          open = away / (away + out * out)
          snug = away / (away + small * small)
        } else {
          // Right behind it, where light only comes in at the side.
          open = snug = (gap * gap) / (gap * gap + leave * leave)
        }
        if (open < wide[i]) wide[i] = open
        if (snug < close[i]) close[i] = snug
      }
    }
  }
  let far = 0
  let near = 0
  for (let i = 0; i < COUNT; i++) {
    far += wide[i]
    near += close[i]
  }
  far /= COUNT
  near /= COUNT
  const open = (1 - CORNERS * (1 - far)) * (1 - TOUCH * (1 - near))
  return Math.max(DARKEST, open)
}
