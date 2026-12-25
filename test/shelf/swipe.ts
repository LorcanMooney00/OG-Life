import type { Way } from '../../src/scene/gaze'

type Shelf = {
  look: (way: Way, held?: boolean) => void
  reach: () => readonly number[]
}

/** How far a finger goes before it is a swipe, and how fast a flick is. */
const FIRM = 10
const FLICK = 0.35
/** A trackpad goes on for a while after the fingers have left it. */
const PAUSE = 650

/**
 * Lets the reader look around with a finger, a trackpad or the arrow keys. From
 * the books it is one step to the left, to the right or down, and one step back.
 */
export function lookAround(
  host: HTMLElement,
  shelf: () => Shelf,
  {
    arrived,
    tapped,
  }: { arrived: (at: Way) => void; tapped: (x: number, y: number) => void },
) {
  let at: Way = [0, 0]
  const go = (way: Way) => {
    const elsewhere = way[0] !== at[0] || way[1] !== at[1]
    at = way
    shelf().look(at)
    if (elsewhere) arrived(at)
  }
  /** How far each way there is to go from here, along one axis. */
  const room = (axis: number) =>
    at[1 - axis]
      ? [0, 0]
      : [at[axis] > 0 || axis ? 0 : -1, at[axis] < 0 ? 0 : 1]
  const along = (axis: number, n: number): Way =>
    axis ? [at[0], n] : [n, at[1]]
  const step = (axis: number, way: number) => {
    const [least, most] = room(axis)
    go(along(axis, Math.max(least, Math.min(most, at[axis] + way))))
  }

  let from = [0, 0]
  let axis = -1
  let last = { spot: 0, at: 0, speed: 0 }
  host.onpointerdown = (e) => {
    host.setPointerCapture(e.pointerId)
    from = [e.clientX, e.clientY]
    axis = -1
  }
  host.onpointermove = (e) => {
    if (!host.hasPointerCapture(e.pointerId)) return
    const spot = [e.clientX, e.clientY]
    const gone = from.map((n, i) => n - spot[i])
    if (axis < 0) {
      if (Math.hypot(...gone) < FIRM) return
      axis = Number(Math.abs(gone[1]) > Math.abs(gone[0]))
      last = { spot: spot[axis], at: e.timeStamp, speed: 0 }
    }
    const time = Math.max(1, e.timeStamp - last.at)
    const speed = (last.spot - spot[axis]) / time
    last = { spot: spot[axis], at: e.timeStamp, speed }
    // Past either end it follows less and less, so nobody feels a wall.
    const [least, most] = room(axis)
    const to = at[axis] + gone[axis] / shelf().reach()[axis]
    const inside = Math.max(least, Math.min(most, to))
    const over = to - inside
    shelf().look(along(axis, inside + over / (3 + 12 * Math.abs(over))), true)
  }
  host.onpointerup = (e) => {
    if (axis < 0) return tapped(e.clientX, e.clientY)
    const gone =
      (from[axis] - [e.clientX, e.clientY][axis]) / shelf().reach()[axis]
    const flick = Math.abs(last.speed) > FLICK
    step(axis, flick ? Math.sign(last.speed) : Math.round(gone))
  }
  host.onpointercancel = () => go(at)

  let wheeled = 0
  host.onwheel = (e) => {
    const moved = [e.deltaX, e.deltaY]
    const way = Number(Math.abs(moved[1]) > Math.abs(moved[0]))
    if (Math.abs(moved[way]) < 8 || e.timeStamp - wheeled < PAUSE) return
    wheeled = e.timeStamp
    step(way, Math.sign(moved[way]))
  }
  window.onkeydown = ({ key }) => {
    const i = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(key)
    if (i >= 0) step(i % 2, i < 2 ? -1 : 1)
  }
  return { go, at: () => at }
}
