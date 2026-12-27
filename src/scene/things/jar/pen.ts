import { Mesh, STRIDE } from '../../geometry'
import { onBody, onCap, type Ink } from './art'
import { clip, underClip } from './clip'
import { rounded, type Outline } from './outline'

/** A pen from its foot to the end of its cap, which is up, and where that begins. */
export const LONG = 176
export const MOUTH = 114
/** The cap is drawn from just below its mouth. */
const LIP = MOUTH - 0.4

const body: Outline = [
  [0, 0],
  [5.5, 0.1],
  [6.6, 0.9],
  [6.95, 3],
  [7, 8],
  [7.1, 40],
  [7.3, 80],
  [7.5, MOUTH - 9],
  [7.5, MOUTH - 2.5],
  [7.5, MOUTH + 0.4],
]
/** A bead round its mouth, and a step down to where a thumb holds it. */
const mouth: Outline = [
  [7.3, LIP + 0.3],
  [8.5, LIP],
  [9.2, MOUTH + 0.2],
  [9.45, MOUTH + 1.2],
  [9.4, MOUTH + 3.6],
  [9, MOUTH + 4.7],
  [8.3, MOUTH + 5.4],
]
/** From above the ridges to its end, which is a little hollow. */
const top: Outline = [
  [8.3, MOUTH + 28],
  [8.75, MOUTH + 28.7],
  [8.8, MOUTH + 30],
  [8.6, MOUTH + 40],
  [8.2, LONG - 9],
  [7.8, LONG - 4.4],
  [7, LONG - 1.8],
  [5.7, LONG - 0.3],
  [4.5, LONG],
  [3.8, LONG - 0.5],
  [0, LONG - 0.7],
]
/** The ridges: how many, how thick the cap is on and between them, and where they begin
 * and end. */
const RIDGES = 16
const [ON, BETWEEN] = [9, 8.35]
const HELD = [MOUTH + 5, MOUTH + 6.6, MOUTH + 17, MOUTH + 27, MOUTH + 28.4]
/** Each has a groove, where the drawing has its line, and two edges that light bends
 * around. */
const GROOVE = 0.19
const EDGES = [0, 0.3, 0.7]
const TILT = 0.62

/** How thick a pen is there, but for its clip. */
export function thickAt(y: number) {
  const line = [...body, ...mouth.slice(1, -1), [ON, HELD[1]], ...top.slice(1)]
  const after = line.findIndex(([, high]) => high >= y)
  if (after < 1) return 0
  const [[r, h], [s, i]] = [line[after - 1], line[after]]
  return r + ((s - r) * (y - h)) / (i - h || 1)
}

type Onto = ReturnType<typeof onBody>

/** Turned like the jar, with its print from `onto`, for which it is `long` from there on. */
function turned(
  mesh: Mesh,
  line: Outline,
  [from, long]: [number, number],
  onto: Onto,
  open: (y: number, round: number) => number,
) {
  const start = mesh.data.length
  mesh.lathe(line, 0, 0, 0, 24)
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const [y, round] = [data[i + 1], data[i + 6]]
    const along = Math.min(1, Math.max(0, (y - from) / long))
    ;[data[i + 6], data[i + 7]] = onto(along, round)
    data[i + 8] = open(y, round)
  }
}

/** What a thumb holds the cap by. The ridges run out at both ends. */
function ridges(mesh: Mesh, onto: Onto) {
  const count = RIDGES * EDGES.length
  mesh.grid(count, HELD.length - 1, (u, v) => {
    const n = Math.round(u * count)
    const row = Math.round(v * (HELD.length - 1))
    const edge = EDGES[n % EDGES.length]
    const round = (Math.floor(n / EDGES.length) + GROOVE + edge) / RIDGES
    const isEnd = row === 0 || row === HELD.length - 1
    const isGroove = !edge
    const a = round * 2 * Math.PI
    const facing = a + (isGroove || isEnd ? 0 : edge < 0.5 ? -TILT : TILT)
    const r = isGroove || isEnd ? BETWEEN : ON
    const [s, t] = onto((HELD[row] - LIP) / (LONG - LIP), round % 1)
    return [
      [r * Math.sin(a), HELD[row], r * Math.cos(a)],
      [Math.sin(facing), 0, Math.cos(facing)],
      ...([s, t] as const),
      (isGroove || isEnd ? 0.6 : 1) * underClip(HELD[row], round),
    ]
  })
}

/** A pen that stands on its end, with its clip in front. */
export function pen(ink: Ink) {
  const mesh = new Mesh()
  // The bead of the cap keeps the light from what is right below it.
  turned(mesh, body, [0, MOUTH], onBody(ink), (y) => (y > MOUTH - 1 ? 0.45 : 1))
  const capped = [LIP, LONG - LIP] as [number, number]
  turned(mesh, mouth, capped, onCap(ink), (y) => (y > MOUTH + 5 ? 0.55 : 1))
  ridges(mesh, onCap(ink))
  turned(mesh, rounded(top, 1), capped, onCap(ink), underClip)
  clip(mesh, ink)
  return mesh
}
