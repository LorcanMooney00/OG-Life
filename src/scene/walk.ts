import { clamp } from './easing'
import type { Way } from './gaze'
import type { Point } from './geometry'
import { viewFrom, type Shelves } from './view'

/** The bookcase, as far as it matters to the board beside it. */
type Bookcase = Shelves & {
  k: number
  /** Where its right end is, and its top, and the floor that it stands on. */
  end: number
  cap: number
  foot: number
  floor: number
  /** The wall behind it, which the board hangs on. */
  rear: number
}
/** Where the board is on the page while that stands still, and how large. */
export type Spot = Record<'left' | 'top' | 'width' | 'height', number>

/** From the bookcase to the frame of the board. */
const APART = 128
/** Nothing of the bookcase, nor what sticks out at its top, is in sight at rest. */
const CLEAR = 24
/** How far the front of the board is from the wall. */
const HUNG = 30
/** How high the rail on the wall is. The board is over that, at the height of the eyes,
 * and a longer one goes further up. */
const RAIL = 560
/** What is left around the whole board while the reader sees all of it, and the
 * tab at the foot of the screen, which stays. */
const AROUND = 84
const TAB = 74
/** The floor goes on for a little more than one sees of it. */
const SPARE = 100
/** The reader always takes a step back, also where the board is a small one, but
 * not so far for a very long one that there would be nothing to make out. */
const LARGEST = 0.72
const SMALLEST = 0.2

/** By then the reader is as far back as they go, in front of the board, and from
 * then on they step closer. */
const THERE = 0.54
const EVEN = 0.78

// The turn itself is slow at both ends. So each of these only rests at the end
// that lies in the middle of it.
const swinging = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2

/** Evens the turn out a little, so that a tap is answered sooner and the whole
 * board stays in sight for longer. */
const evened = (t: number) =>
  t < 0.5 ? (2 * t) ** EVEN / 2 : 1 - (2 - 2 * t) ** EVEN / 2

/** How much of the way past the bookcase is done. The reader looks nowhere else in
 * it any more once they are in front of the board, so that all of it is in sight. */
export const along = (turned: number) => swinging(evened(clamp(turned)) / THERE)

/** Where the board hangs beside the bookcase, and from where it is looked at. At the
 * end the reader is as close to it as to the page, so a pixel of that is one here. */
export function standing(
  {
    k,
    end,
    floor,
    rear,
    cap,
    foot,
  }: Pick<Bookcase, 'k' | 'end' | 'floor' | 'rear' | 'cap' | 'foot'>,
  [width, height, eye]: number[],
  spot: Spot,
  /** How far over the rail the board ends. */
  above: number,
) {
  const plane = rear + HUNG * k
  // From in front of the board the far edge of its end is the last one sees of it.
  const past = (width / 2) * ((plane - rear) / eye)
  const left = end + Math.max(APART * k, past + spot.left + CLEAR)
  const rail = floor + RAIL * k
  const top = rail + above + spot.height
  const near = Math.max(
    SMALLEST,
    Math.min(
      LARGEST,
      width / (spot.width + 2 * AROUND),
      (height - TAB) / (top - floor + 2 * AROUND),
    ),
  )
  const small = Math.min(
    width / (2 * end + 190 * k),
    (height - TAB) / (cap - foot + 330 * k),
  )
  const middle = Math.max(
    (top + floor - TAB / near) / 2,
    top + AROUND - height / 2 / near,
  )
  const page = [left + width / 2 - spot.left, top + spot.top - height / 2]
  // A board that is too wide for the screen even then is passed along, and only as
  // far as to where the reader steps up to it.
  const centre = left + spot.width / 2
  const over = Math.max(0, spot.width / 2 + AROUND - width / 2 / near)
  const across = centre + Math.max(-over, Math.min(over, page[0] - centre))
  return {
    ...{ left, top, floor, rail, plane },
    ...{ width: spot.width, height: spot.height },
    /** The middle of the page, once the reader stands in front of it. */
    page,
    /** The middle of the view from furthest away, and how large the board is then.
     * Its top is always in sight. */
    whole: [across, middle],
    near,
    /** All of the bookcase, and how large it is with some of the wall around it. */
    shelf: {
      ...{ middle: (cap + foot) / 2 - TAB / 2 / small, small },
      end,
      cap,
      foot,
    },
    /** How large the page is in the end. */
    ends: 1,
  }
}
export type Standing = ReturnType<typeof standing>
/** What the way there depends on. */
export type Path = Pick<
  Standing,
  'page' | 'whole' | 'near' | 'ends' | 'plane' | 'shelf'
>

/**
 * How far everything is moved for a reader who has `turned` that part of the way
 * from the books to the board: across, up, and back. They step back from the books,
 * go past the end of the bookcase, see the whole board, and step right up to it.
 */
export function walk(
  { page, whole, near, ends, plane, shelf }: Path,
  eye: number,
  turned: number,
): Point {
  const t = clamp(turned)
  const ease = (from: number, to: number) => {
    const n = clamp((t - from) / (to - from))
    return n * n * n * (n * (6 * n - 15) + 10)
  }
  // TRIAL: `stage` holds the reader still for pictures, see kit-room. It goes before
  // any of this is live.
  const { stage } = globalThis as { stage?: number[] }
  const [out, over, closer, aside, above] = stage ?? [
    ease(0, 0.46),
    ease(0.26, 0.74),
    ease(0.54, 1),
  ]
  const { middle, small, end, cap, foot } = shelf
  const sizes = [(eye - plane) / eye, 1 / small, 1 / near, 1 / ends]
  const [f, g, h, e] = sizes.map(Math.log)
  const far = Math.exp(f + (g - f) * out + (h - g) * over + (e - h) * closer)
  const part = (n: number, from: number, to: number) =>
    clamp((Math.exp(n) - Math.exp(from)) / (Math.exp(to) - Math.exp(from) || 1))
  const back = part(f + (g - f) * out, f, g)
  const up = part(h + (e - h) * closer, h, e)
  let [x, y] = [0, middle].map((from, i) => {
    const across = from * back + (whole[i] - from) * over
    return across + (page[i] - whole[i]) * up
  })
  if (aside || above)
    [x, y] = [(aside ?? 0) * end, above ? (above > 0 ? cap : foot) : middle]
  return [-x, -y, eye - plane - eye * far]
}

/** In so many places on the way it is worked out what one sees of the floor. */
const STEPS = 60

/** A piece of the floor: from where to where across, and how far from the wall it
 * begins and how deep it is. */
export type Piece = { from: number; to: number; begins: number; deep: number }

/** What whoever looks there in the bookcase at first sees on the way: how deep the
 * floor is and how far it goes to either side, and from where to where the wall goes,
 * and how far up. Over the bookcase there is some of the wall, too. */
function seenFrom(
  [aside, down]: Way,
  path: Path & Pick<Standing, 'floor'>,
  room: Bookcase,
  [width, height, eye]: number[],
) {
  let [deep, left, right] = [0, room.end, room.end]
  let [from, to, up] = [room.end, room.end, room.cap]
  for (let i = 0; i <= STEPS; i++) {
    const rest = 1 - along(i / STEPS)
    const [gazed, turned] = [
      viewFrom(room, [aside * rest, down * rest]),
      walk(path, eye, i / STEPS),
    ]
    const [x, y, z] = gazed.map((n, axis) => n + turned[axis])
    const far = (eye - z - room.rear) / eye
    const half = (width / 2) * far
    const top = (height / 2) * far - y
    to = Math.max(to, half - x + SPARE)
    up = Math.max(up, top + SPARE)
    from = Math.min(from, -half - x - SPARE)
    const under = path.floor + y
    // Where the lower edge of the screen meets it.
    const seen = eye - z + (under * 2 * eye) / height - room.rear
    if (under >= 0 || seen <= 0) continue
    deep = Math.max(deep, seen + SPARE)
    left = Math.min(left, -half - x - SPARE)
    right = Math.max(right, half - x + SPARE)
  }
  return { deep, left, right, from, to, up }
}

/**
 * The floor and the wall, as far as anyone sees of them on the way. The floor is in
 * pieces, as a large one that goes on behind the reader is slow to draw. The first two
 * are for whoever turns from the books. Who turns from the lowest shelf has the floor
 * closer to their feet and sees more of it, also before the bookcase: that is on the
 * others. `before` is the way they still come from, if the board has changed on it.
 */
export function roomSeen(
  board: Standing,
  room: Bookcase,
  size: number[],
  before: Path = board,
) {
  const seen = (way: Way) =>
    [board, { ...before, floor: board.floor }].map((path) =>
      seenFrom(way, path, room, size),
    )
  const first = seen([0, 0])
  const all = [-1, 0, 1].flatMap((aside) =>
    room.rows.flatMap((_, down) => seen([aside, down])),
  )
  const deep = Math.max(...first.map((one) => one.deep))
  const left = Math.min(...first.map((one) => one.left))
  const aside = Math.min(...all.map((one) => one.left))
  const right = Math.max(...all.map((one) => one.right))
  const further = Math.max(...all.map((one) => one.deep)) - deep
  const floors: Piece[] = [
    { from: left, to: right, begins: 0, deep: deep / 2 },
    { from: left, to: right, begins: deep / 2, deep: deep / 2 },
    { from: aside, to: left, begins: 0, deep },
    { from: aside, to: right, begins: deep, deep: further },
  ]
  const wall = {
    from: Math.min(...all.map((one) => one.from)),
    to: Math.max(...all.map((one) => one.to)),
    up: Math.max(...all.map((one) => one.up)),
  }
  return { floors, wall }
}

/** Whether any of a piece is on the screen, which its far right corner says. */
export function isInSight(
  { to, begins }: Piece,
  [x, y, z]: Point,
  { floor, rear }: Pick<Bookcase, 'floor' | 'rear'>,
  [width, height, eye]: number[],
) {
  const far = eye - z - rear - begins
  if (far <= 0) return false
  return (
    ((floor + y) * eye) / far > -height / 2 &&
    ((to + x) * eye) / far > -width / 2
  )
}
