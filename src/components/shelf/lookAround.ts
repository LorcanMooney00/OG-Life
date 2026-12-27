import type { Motion, Way } from '../../scene/gaze'

/** How far a finger goes before it is a swipe, how fast a flick is, and what is as
 * good as standing still. */
const FIRM = 10
const FLICK = 0.35
const SLOW = 0.1
/** Without a flick, this much of the way to another shelf is enough. */
const ENOUGH = 0.28
/** Along a shelf the view glides on for this long, and a little less to a place
 * that is known, or when it would go too far. */
const GLIDE = 325
const HOME = 200
const SHORT = 90
/** It stops anywhere, but is straightened when it is nearly so. One that is on its
 * way is taken along from further off than one that was put down there. */
const NEARLY = 0.16
const CLOSE_BY = 0.32
/** A trackpad goes on for a while after the fingers have left it, weaker and weaker. */
const PAUSE = 650
/** It is at its strongest by then, and this long without it is a new push. */
const PEAK = 250
const QUIET = 150
/** It has to go this far before it is clear which way, and this strong to turn. */
const CLEAR = 4
const STRONG = 8

const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']

const between = (n: number, [least, most]: number[]) =>
  Math.max(least, Math.min(most, n))
const flat = (n: number) => Math.round(n) + 0

/**
 * Lets the reader look around the shelves with a finger, a trackpad or the arrow
 * keys: along a shelf as far as they like, and from shelf to shelf. That is for shelves
 * of the usual size. Larger or smaller ones are up to `lookCloser`.
 */
export function lookAround(
  host: HTMLElement,
  {
    look,
    view,
    whereIs,
    reach,
    arrived,
    isFree = () => false,
  }: {
    look: (way: Way, motion?: Motion) => void
    /** Where the view is right now, which can be on its way. */
    view: () => Way
    /** What stands at a spot on the screen. */
    whereIs: (x: number, y: number) => Way | undefined
    reach: () => { across: number; down: number[] }
    /** Told which place is looked at from now on, more than any other. */
    arrived: (at: Way) => void
    /** Whether they are of another size right now, and move in any direction. */
    isFree?: () => boolean
  },
) {
  /** Where the view is, or will be. */
  let at: Way = [0, 0]
  let told = at
  /** Straightens the shelf once a trackpad is quiet, unless it goes elsewhere. */
  let rest: ReturnType<typeof setTimeout> | undefined
  const tell = (near: Way) => {
    if (near.join() === told.join()) return
    told = near
    arrived(near)
  }
  const go = (way: Way, motion?: Motion) => {
    clearTimeout(rest)
    at = way
    look(at, motion)
    tell([flat(at[0]), flat(at[1])])
  }
  /** While a page is looked for there is a list over the shelves. */
  const covered = () => !!host.querySelector('.shelf-index')
  /** What can be reached from somewhere in one go. The books are never skipped. */
  const room = (from: number, axis: number) => {
    const [least, most] = axis ? [0, reach().down.length - 1] : [-1, 1]
    return [
      Math.max(least, Math.ceil(from) - 1),
      Math.min(most, Math.floor(from) + 1),
    ]
  }
  /** To the next place that way. */
  const step = (axis: number, way: number) => {
    const next = way < 0 ? Math.ceil(at[axis]) - 1 : Math.floor(at[axis]) + 1
    const to = way ? between(next, room(at[axis], axis)) : flat(at[axis])
    go(axis ? [flat(at[0]), to] : [to, at[1]])
  }
  /** Lets go of a shelf that moves by itself, or that stands still. */
  const letGo = (speed: number, limits: number[]) => {
    const { across } = reach()
    const there = between(at[0] + (speed * GLIDE) / across, limits)
    const next = flat(there)
    const nearly = Math.abs(speed) > SLOW ? CLOSE_BY : NEARLY
    const to = Math.abs(there - next) < nearly ? next : there
    // As fast as the finger was, wherever it ends.
    const time = Math.abs(((to - at[0]) * across) / speed)
    const most = to === next ? HOME : GLIDE
    const glide = Math.max(SHORT, Math.min(most, time || SHORT))
    go([to, at[1]], { glide })
  }
  /** How many shelves it is to have gone this far. */
  const shelves = (gone: number) => {
    const { down } = reach()
    const from = down[at[1]]
    const next = down[at[1] + Math.sign(gone)] ?? from + 300
    return gone / (Math.abs(next - from) || 300)
  }

  /** The finger that is down, and since it is a swipe, along which axis. */
  let finger = -1
  let from = [0, 0]
  let axis = -1
  let began = at
  /** How far along the shelf it can go from where it was, or was on its way to. */
  let limits = [0, 0]
  /** Whether it has stopped a shelf that was still moving. */
  let caught = false
  let last = { spot: 0, at: 0, speed: 0 }
  const spotOf = (e: PointerEvent) => [e.clientX, e.clientY]
  const down = (e: PointerEvent) => {
    // A second one, or the palm of the hand.
    if (!e.isPrimary || isFree()) return
    axis = -1
    finger = -1
    caught = false
    // The tab at the foot has a drag of its own.
    const onTab = (e.target as Element).closest('.hold-notch')
    if (onTab || covered()) return
    finger = e.pointerId
    from = spotOf(e)
    limits = room(at[0], 0)
    clearTimeout(rest)
    const now = view()
    const glides = Math.abs(now[0] - at[0]) > 0.03 && now[1] === at[1]
    // A mouse is quick enough to click on what still moves.
    caught = glides && e.pointerType !== 'mouse'
    if (caught) go(now, { held: true })
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    if (!e.buttons) return cancel(e)
    const spot = spotOf(e)
    const gone = from.map((n, i) => n - spot[i])
    if (axis < 0) {
      if (Math.hypot(...gone) < FIRM) return
      axis = Number(Math.abs(gone[1]) > Math.abs(gone[0]))
      last = { spot: spot[axis], at: e.timeStamp, speed: 0 }
      host.setPointerCapture(finger)
      // From here on, or it would jump that far.
      from = spot
      began = view()
      return
    }
    const time = Math.max(1, e.timeStamp - last.at)
    // Taken over a few moments, as the very last one is often a standstill.
    const now = (last.spot - spot[axis]) / time
    const speed = last.speed + (now - last.speed) * Math.min(1, time / 40)
    last = { spot: spot[axis], at: e.timeStamp, speed }
    // Past either end it follows less and less, so nobody feels a wall.
    const by = axis ? shelves(gone[1]) : gone[0] / reach().across
    const to = began[axis] + by
    const inside = between(to, axis ? room(at[1], 1) : limits)
    const over = to - inside
    const there = inside + over / (3 + 12 * Math.abs(over))
    if (axis) look([at[0], there], { held: true })
    else go([there, at[1]], { held: true })
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = -1
    if (axis < 0) {
      if (caught || at[0] !== flat(at[0])) letGo(0, limits)
      return
    }
    // It rested before it was lifted.
    const speed = e.timeStamp - last.at > 80 ? 0 : last.speed
    if (!axis) return letGo(speed, limits)
    const gone = shelves(from[1] - spotOf(e)[1])
    const flick = Math.abs(speed) > FLICK
    const far = Math.abs(gone) > ENOUGH
    step(1, flick ? Math.sign(speed) : far ? Math.sign(gone) : 0)
  }
  const cancel = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = -1
    if (axis > 0) step(1, 0)
    else letGo(0, limits)
  }
  /** Or Android takes it for a scroll of its own, and loses the next tap. */
  const isOurs = (e: TouchEvent) => {
    if (finger >= 0 && axis >= 0) e.preventDefault()
  }
  /** The end of a swipe is no tap on the book it happens to end on. */
  const click = (e: MouseEvent) => {
    if ((axis < 0 && !caught) || !e.detail) return
    axis = -1
    caught = false
    e.preventDefault()
    e.stopPropagation()
  }

  let push = {
    ...{ stepped: 0, at: 0, heading: 0, weakest: 0 },
    /** The way it goes, once that is clear, and how far it has gone until then. */
    ...{ axis: -1, gone: [0, 0], room: [0, 0] },
  }
  const wheel = (e: WheelEvent) => {
    // With Ctrl or Cmd it makes them larger or smaller.
    if (e.ctrlKey || e.metaKey || isFree()) return
    const now = e.timeStamp
    const moved = [e.deltaX, e.deltaY]
    const [along, beside] = [push.axis, 1 - push.axis].map((i) =>
      Math.abs(moved[i] ?? 0),
    )
    const turns = push.axis >= 0 && beside > STRONG && beside > 2 * along
    if (turns || now - push.at > QUIET)
      push = { ...push, axis: -1, gone: [0, 0], room: room(at[0], 0) }
    push.at = now
    if (covered()) return
    // One push goes one way, however crooked it is.
    const isFirst = push.axis < 0
    if (isFirst) {
      push.gone = push.gone.map((n, i) => n + moved[i])
      const [x, y] = push.gone.map(Math.abs)
      if (Math.max(x, y) < CLEAR) return
      push.axis = Number(y > x)
    }
    const by = isFirst ? push.gone : moved
    if (push.axis) return wheelDown(now, by[1], isFirst)
    go([between(at[0] + by[0] / reach().across, push.room), at[1]], {
      glide: 40,
    })
    rest = setTimeout(() => letGo(0, push.room), QUIET)
  }
  /** From shelf to shelf, one for a push. */
  const wheelDown = (now: number, moved: number, isFirst: boolean) => {
    const by = Math.abs(moved)
    const heading = Math.sign(moved)
    const { stepped } = push
    const isNew = isFirst || heading !== push.heading
    // Nothing for a push that has had no step yet.
    let weakest = isNew ? 0 : push.weakest
    const again = by <= 1.5 * weakest || now - stepped < PAUSE
    if (weakest) weakest = now - stepped < PEAK ? by : Math.min(weakest, by)
    push = { ...push, heading, weakest }
    if (by < 8 || again) return
    push = { ...push, stepped: now, weakest: by }
    step(1, heading)
  }
  const key = (e: KeyboardEvent) => {
    const i = keys.indexOf(e.key)
    if (i < 0 || covered() || isFree()) return
    e.preventDefault()
    step(i % 2, i < 2 ? -1 : 1)
  }

  const off = new AbortController()
  const on = { signal: off.signal }
  host.addEventListener('pointerdown', down, on)
  host.addEventListener('pointermove', move, on)
  host.addEventListener('pointerup', up, on)
  host.addEventListener('pointercancel', cancel, on)
  host.addEventListener('touchmove', isOurs, { ...on, passive: false })
  host.addEventListener('click', click, { ...on, capture: true })
  host.addEventListener('wheel', wheel, { ...on, passive: true })
  window.addEventListener('keydown', key, on)
  return {
    go: (way: Way) => go(way),
    /** Another hand has them, and nothing here moves them any more. */
    leave: () => {
      clearTimeout(rest)
      finger = axis = -1
      caught = false
    },
    /** They are back at one of the usual places, or as good as that. */
    begin: (way: Way) => void (at = way),
    tell,
    told: () => told,
    /** Looks at whatever was tapped, unless that is what is looked at. */
    tapped: (x: number, y: number) => {
      const there = whereIs(x, y)
      if (!there) return false
      const isThere = there.join() === told.join()
      const isStraight = there.join() === at.join()
      if (!isStraight) go(there)
      return !isThere || (!isStraight && !there.some(Boolean))
    },
    stop: () => {
      clearTimeout(rest)
      off.abort()
    },
  }
}
