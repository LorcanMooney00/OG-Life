import { BOARDS } from './stillBeyond'

/** Which of them are a little darker, and how far down each of them ends, where the foot of
 * the wall is as far under the eyes of the reader as 1. */
const DARKER = [1, 4, 6]
const ENDS = [1.62, 1.18, 2.6, 1.36, 3.4, 1.27, 2.05, 1.09]
/** So many there are to either side, and they come so far to the reader. */
const EACH = 3 * BOARDS
const LONG = 10
/** The gap between two of them, and how thin that looks for whoever looks along it. */
const GAP = 0.012
const THIN = 0.35

const all = Array.from({ length: 2 * EACH }, (_, i) => i - EACH)
const nth = (board: number) => (board + EACH) % BOARDS
/** From the wall to the reader, and so much wider on the way. All of the edges come from
 * one spot, which is as high as their eyes. */
const strip = (from: number, to: number) =>
  `M${from} 1H${to}L${to * LONG} ${LONG}H${from * LONG}z`

/** The boards of the floor in the pictures of the room. How they lie there is up to
 * `stillAt`. */
export function StillFloor() {
  const dark = all.filter((board) => DARKER.includes(nth(board)))
  const gaps = all.map((board) => strip(board - GAP, board + GAP))
  const ends = all.map((board) => {
    const down = ENDS[nth(board)]
    return `M${board * down} ${down}h${down}v${GAP * down * down * THIN}h${-down}z`
  })
  return (
    <svg className="still-floor">
      <g>
        <path d={dark.map((board) => strip(board, board + 1)).join('')} />
        <path className="still-gaps" d={[...gaps, ...ends].join('')} />
      </g>
    </svg>
  )
}
