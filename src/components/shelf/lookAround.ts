import type { Way } from '../../scene/gaze'

/** How far a finger goes before it is a swipe, and how fast a flick is. */
const FIRM = 10
const FLICK = 0.35
/** Without a flick, this much of the way is enough. */
const ENOUGH = 0.28
/** A trackpad goes on for a while after the fingers have left it, weaker and weaker. */
const PAUSE = 650
/** It is at its strongest by then, and this long without it is a new push. */
const PEAK = 250
const QUIET = 150
/** Within this much of an edge of the screen, a tap looks that way. */
const EDGE = 0.08
const FOOT = 0.9
/** The shelf above is in sight down to here. */
const ABOVE = 0.3

const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']

/**
 * Lets the reader look around the shelves with a finger, a trackpad or the arrow
 * keys, one step at a time: to either side, and down to the shelves below.
 */
export function lookAround(
  host: HTMLElement,
  {
    look,
    reach,
    arrived,
  }: {
    look: (way: Way, held?: boolean) => void
    reach: () => { across: number; down: number[] }
    /** Told where the reader looks from now on. */
    arrived: (at: Way) => void
  },
) {
  let at: Way = [0, 0]
  /** Says whether that is somewhere else. */
  const go = (way: Way) => {
    const elsewhere = way[0] !== at[0] || way[1] !== at[1]
    at = way
    look(at)
    if (elsewhere) arrived(at)
    return elsewhere
  }
  /** While a page is looked for there is a list over the shelves. */
  const covered = () => !!host.querySelector('.shelf-index')
  /** How far there is to go from here along one axis, a step at the most. */
  const room = (axis: number) => {
    const [least, most] = axis ? [0, reach().down.length - 1] : [-1, 1]
    return [Math.max(least, at[axis] - 1), Math.min(most, at[axis] + 1)]
  }
  /** How many steps it is to have gone this far. */
  const steps = (axis: number, gone: number) => {
    const { across, down } = reach()
    if (!axis) return gone / across
    const from = down[at[1]]
    const next = down[at[1] + Math.sign(gone)] ?? from + 300
    return gone / (Math.abs(next - from) || 300)
  }
  const along = (axis: number, n: number): Way =>
    axis ? [at[0], n] : [n, at[1]]
  const step = (axis: number, way: number) => {
    const [least, most] = room(axis)
    return go(along(axis, Math.max(least, Math.min(most, at[axis] + way))))
  }

  /** The finger that is down, and since it is a swipe, along which axis. */
  let finger = -1
  let from = [0, 0]
  let axis = -1
  let last = { spot: 0, at: 0, speed: 0 }
  const spotOf = (e: PointerEvent) => [e.clientX, e.clientY]
  const down = (e: PointerEvent) => {
    // A second one, or the palm of the hand.
    if (!e.isPrimary) return
    axis = -1
    finger = -1
    // The tab at the foot has a drag of its own.
    const onTab = (e.target as Element).closest('.hold-notch')
    if (onTab || covered()) return
    finger = e.pointerId
    from = spotOf(e)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    if (!e.buttons) return void (finger = -1)
    const spot = spotOf(e)
    const gone = from.map((n, i) => n - spot[i])
    if (axis < 0) {
      if (Math.hypot(...gone) < FIRM) return
      axis = Number(Math.abs(gone[1]) > Math.abs(gone[0]))
      last = { spot: spot[axis], at: e.timeStamp, speed: 0 }
      host.setPointerCapture(finger)
    }
    const time = Math.max(1, e.timeStamp - last.at)
    // Taken over a few moments, as the very last one is often a standstill.
    const now = (last.spot - spot[axis]) / time
    const speed = last.speed + (now - last.speed) * Math.min(1, time / 40)
    last = { spot: spot[axis], at: e.timeStamp, speed }
    // Past either end it follows less and less, so nobody feels a wall.
    const [least, most] = room(axis)
    const to = at[axis] + steps(axis, gone[axis])
    const inside = Math.max(least, Math.min(most, to))
    const over = to - inside
    look(along(axis, inside + over / (3 + 12 * Math.abs(over))), true)
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = -1
    if (axis < 0) return
    const gone = steps(axis, from[axis] - spotOf(e)[axis])
    const flick = Math.abs(last.speed) > FLICK
    const far = Math.abs(gone) > ENOUGH
    step(axis, flick ? Math.sign(last.speed) : far ? Math.sign(gone) : 0)
  }
  const cancel = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = -1
    go(at)
  }
  /** The end of a swipe is no tap on the book it happens to end on. */
  const click = (e: MouseEvent) => {
    if (axis < 0 || !e.detail) return
    axis = -1
    e.preventDefault()
    e.stopPropagation()
  }

  let push = { stepped: 0, at: 0, heading: 0, weakest: 0 }
  const wheel = (e: WheelEvent) => {
    const moved = [e.deltaX, e.deltaY]
    const way = Number(Math.abs(moved[1]) > Math.abs(moved[0]))
    const by = Math.abs(moved[way])
    const heading = Math.sign(moved[way]) * (way + 1)
    const { stepped, at } = push
    const isNew = e.timeStamp - at > QUIET || heading !== push.heading
    // Nothing for a push that has had no step yet.
    let weakest = isNew ? 0 : push.weakest
    const again = by <= 1.5 * weakest || e.timeStamp - stepped < PAUSE
    if (weakest)
      weakest = e.timeStamp - stepped < PEAK ? by : Math.min(weakest, by)
    push = { stepped, at: e.timeStamp, heading, weakest }
    if (by < 8 || again || covered()) return
    push = { ...push, stepped: e.timeStamp, weakest: by }
    step(way, Math.sign(moved[way]))
  }
  const key = (e: KeyboardEvent) => {
    const i = keys.indexOf(e.key)
    if (i < 0 || covered()) return
    e.preventDefault()
    step(i % 2, i < 2 ? -1 : 1)
  }

  const off = new AbortController()
  const on = { signal: off.signal }
  host.addEventListener('pointerdown', down, on)
  host.addEventListener('pointermove', move, on)
  host.addEventListener('pointerup', up, on)
  host.addEventListener('pointercancel', cancel, on)
  host.addEventListener('click', click, { ...on, capture: true })
  host.addEventListener('wheel', wheel, { ...on, passive: true })
  window.addEventListener('keydown', key, on)
  return {
    go,
    /** Looks at whatever shows at the edge that was tapped, if it was one. */
    tapped: (x: number, y: number) => {
      const [across, down] = [x / host.clientWidth, y / host.clientHeight]
      if (across < EDGE || across > 1 - EDGE)
        return step(0, across < EDGE ? -1 : 1)
      if (down > FOOT) return step(1, 1)
      return down < ABOVE && step(1, -1)
    },
    stop: () => off.abort(),
  }
}
