import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followMover, glide, placeOf, setMover } from './glide'
import { Mover } from './mover'
import type { Drawn } from './place'

/** A scroller as the browser has it: only whole pixels, and never past its end. There are
 * 100 of them past each edge of the screen. */
class Scroller extends EventTarget {
  style = { transform: '' }
  dataset: Record<string, string> = {}
  /** What the room around it says while the scene moves it. */
  room: object | null = null
  clientWidth = 1000
  clientHeight = 900
  offsetLeft = -100
  offsetTop = -100
  parentElement = {
    ...{ clientWidth: 800, clientHeight: 700 },
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  private left = 2000
  private top = 1500
  /** The wall right around the board, and the board. */
  parts: Record<string, object> = {
    '.board-room': {
      style: { transform: '' },
      ...{ offsetLeft: 2000, offsetWidth: 2500 },
      ...{ offsetTop: 1500, offsetHeight: 1200 },
    },
    '.whiteboard': {
      ...{ offsetLeft: 150, offsetWidth: 2200 },
      ...{ offsetTop: 170, offsetHeight: 900 },
    },
  }
  closest() {
    return this.room
  }
  querySelector = (name: string) => this.parts[name]
  get scrollLeft() {
    return this.left
  }
  set scrollLeft(to: number) {
    this.left = Math.max(0, Math.min(8000, Math.round(to)))
  }
  get scrollTop() {
    return this.top
  }
  set scrollTop(to: number) {
    this.top = Math.max(0, Math.min(6000, Math.round(to)))
  }
}
const drawn: Drawn = {
  spot: { left: 2050, top: 1570, width: 2200, height: 900 },
  within: [150, 170],
  middle: 350,
  pens: { green: 1400 },
}
let view: Scroller
let mover: Mover
let frames: FrameRequestCallback[] = []
let now = 0

/** So many pictures, one after the other. */
const show = (pictures: number) => {
  for (let i = 0; i < pictures; i++) {
    now += 16
    for (const frame of frames.splice(0)) frame(now)
  }
}
/** Where it is, counted from where the board begins at the edge of the screen. */
const gone = () => [mover.at[0] - 2000, mover.at[1] - 1500]
const scrolled = () => [view.scrollLeft - 2000, view.scrollTop - 1500]
/** Where one sees the writing, by what the browser was told. */
const writing = () => {
  const [x = 0, y = 0, scale = 1] = (
    view.style.transform.match(/-?[\d.]+(e-\d+)?/g) ?? []
  ).map(Number)
  const [left, top] = scrolled()
  return [left - x / scale, top - y / scale]
}

beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('document', { activeElement: null })
  view = new Scroller()
  mover = new Mover(view as unknown as HTMLElement)
  mover.halt()
  setMover(mover, { straight: (x) => x, drawn: () => drawn })
})
afterEach(() => {
  setMover()
  vi.unstubAllGlobals()
})

it('tells in each picture where exactly the writing is', () => {
  const told: number[][] = []
  const leave = followMover(() => {
    const { spot, scale, pens } = placeOf()!
    const [x, y] = writing()
    expect(spot.left).toBeCloseTo(50 - x, 6)
    expect(spot.top).toBeCloseTo(70 - y, 6)
    expect(pens).toEqual({ green: 1400 })
    told.push([x, y, scale])
  })
  mover.push([300, 120], 40)
  show(60)
  expect(told.length).toBeGreaterThan(10)
  expect(told.at(-1)).toEqual([300, 120, 1])
  expect(Math.min(...told.map(([, , scale]) => scale))).toBeLessThan(0.99)
  const across = told.map(([x]) => x)
  expect(across).toEqual([...across].sort((a, b) => a - b))
  leave()
  mover.push([10, 0], 40)
  const { length } = told
  show(20)
  expect(told).toHaveLength(length)
})
it('goes on from where the last click would have ended', () => {
  mover.push([100, 0], 40)
  show(1)
  mover.push([100, 0], 40)
  show(60)
  expect(gone()).toEqual([200, 0])
})
it('is pushed to the end of the board, and on over the wall by the next push', () => {
  // Many small ones, as a trackpad sends them for a while after the fingers have left it.
  for (let i = 0; i < 40; i++) {
    mover.push([90, -20], 40)
    show(1)
  }
  show(60)
  // It was at the upper end of the board already.
  expect(gone()).toEqual([1500, -91])
  mover.push([Infinity, 0], 90)
  show(90)
  expect(gone()).toEqual([1626, -91])
})
it('stays where a hand has put it down, on a whole pixel', () => {
  mover.hold()
  mover.drag([333.4, 71.7])
  show(4)
  mover.letGo([0, 0])
  show(60)
  expect(gone()).toEqual([333, 72])
  expect(scrolled()).toEqual([333, 72])
  expect(view.style.transform).toBe('')
  expect(mover.isMoving).toBe(false)
})
it('glides on both ways for a hand that was slanting', () => {
  mover.hold()
  mover.drag([100, 50])
  show(2)
  mover.letGo([1, 0.4])
  show(200)
  expect(gone()).toEqual([210, 72])
})
it('tells everyone who follows it, also when it comes and goes', () => {
  const [first, second] = [vi.fn(), vi.fn()]
  const leave = followMover(first)
  followMover(second)
  setMover()
  expect(first).toHaveBeenCalledTimes(1)
  setMover(mover, { straight: (x) => x, drawn: () => drawn })
  expect(first).toHaveBeenCalledTimes(2)
  leave()
  mover.tell()
  expect(first).toHaveBeenCalledTimes(2)
  expect(second).toHaveBeenCalledTimes(3)
})
it('hears in the same picture what something else has moved', () => {
  const told = vi.fn()
  followMover(told)
  view.scrollLeft = 2750
  view.dispatchEvent(new Event('scroll'))
  show(1)
  expect(told).toHaveBeenCalled()
  expect(placeOf()?.spot.left).toBe(-700)
  expect(placeOf()?.scale).toBe(1)
  // Also before the browser has told of it.
  view.scrollLeft = 2900
  expect(placeOf()?.spot.left).toBe(-850)
})
it('is asked for its new place when it has been laid out anew', () => {
  const told = vi.fn()
  followMover(told)
  view.scrollTop = 1540
  mover.tell()
  expect(told).toHaveBeenCalledOnce()
  expect(placeOf()?.spot.top).toBe(30)
})
it('says when it is at rest, and never on the way there', () => {
  const rest = vi.fn(() => expect(mover.isMoving).toBe(false))
  mover.onRest = rest
  mover.push([300, 120], 40)
  // Laid out anew on the way, it isn't at rest yet.
  show(3)
  mover.tell()
  expect(rest).not.toHaveBeenCalled()
  show(80)
  expect(rest).toHaveBeenCalledOnce()
  mover.tell()
  expect(rest).toHaveBeenCalledTimes(2)
  mover.hold()
  mover.pinch(1.5, [400, 350])
  mover.halt()
  expect(rest).toHaveBeenCalledTimes(3)
})
it('stays where it is while the reader is on the way to the shelf', () => {
  view.room = {}
  mover.push([100, 0], 40)
  show(20)
  expect(scrolled()).toEqual([0, 0])
})
it('is nowhere while no board is open', () => {
  setMover()
  expect(placeOf()).toBeUndefined()
})

it('is brought to what is looked for, right in front of its column', () => {
  setMover(mover, { straight: (x) => x + 9, drawn: () => drawn })
  Object.assign(view, {
    scrollTo: ({ left, top }: { left: number; top: number }) =>
      Object.assign(view, { scrollLeft: left, scrollTop: top }),
  })
  glide(view as unknown as HTMLElement, () => (view.scrollLeft = 2700))
  show(60)
  expect(gone()).toEqual([709, 0])
  // It is in sight now, and is only a little too far down.
  glide(view as unknown as HTMLElement, () => (view.scrollTop = 1540))
  show(60)
  expect(gone()).toEqual([709, 40])
  // A column may be wider than the screen there, and the line begins at its edge.
  mover.enlarge(1.5, [300, 260], 0)
  show(1)
  glide(view as unknown as HTMLElement, () => (view.scrollLeft = 3000))
  show(60)
  expect(gone()[0]).toBe(1000)
})

it('is let go of with something written still in sight, and goes on from there', () => {
  mover.written = () => [2420, 3400]
  const swipe = () => {
    mover.hold()
    mover.letGo([9, 0])
    show(200)
    return gone()[0]
  }
  expect([swipe(), swipe()]).toEqual([900, 1500])
})

/** Where a spot of the board is on the screen: how far in it is from its corner. */
const seenAt = ([x, y]: number[]) => {
  const { spot, zoom, scale, middle } = placeOf()!
  const seen = (at: number, middle: number) => middle + scale * (at - middle)
  return [seen(spot.left + zoom * x, 400), seen(spot.top + zoom * y, middle)]
}
/** And which spot of it is there. */
const underAt = ([x, y]: number[]) => {
  const { spot, zoom, scale, middle } = placeOf()!
  const from = (at: number, middle: number) => middle + (at - middle) / scale
  return [
    (from(x, 400) - spot.left) / zoom,
    (from(y, middle) - spot.top) / zoom,
  ]
}
const close = (now: number[], was: number[], digits = 6) =>
  now.forEach((n, i) => expect(n).toBeCloseTo(was[i], digits))

describe('made larger and smaller', () => {
  const spot: [number, number] = [300, 260]
  it('keeps what is under the fingers there, and as large as they have left it', () => {
    const under = underAt(spot)
    mover.hold()
    for (let i = 0; i < 12; i++) {
      mover.pinch(1.04, spot)
      show(1)
      close(seenAt(under), spot)
    }
    mover.letGo([0, 0])
    const before = placeOf()!
    show(80)
    const { zoom, scale, spot: at } = placeOf()!
    expect(mover.isMoving).toBe(false)
    expect([zoom, scale]).toEqual([before.zoom, 1])
    expect(zoom).toBeCloseTo(1.04 ** 12)
    close([at.left, at.top], [before.spot.left, before.spot.top], 0)
  })
  it('gets no larger than twice, and no smaller than all of it on the screen', () => {
    mover.hold()
    mover.pinch(9, spot)
    show(1)
    expect(mover.zoom).toBe(2)
    mover.pinch(0.01, spot)
    show(1)
    // The screen is 800 wide, and the board is 2200.
    expect(mover.zoom).toBeCloseTo(760 / 2200)
    // The fingers turn, and it goes along at once.
    mover.pinch(1.1, spot)
    show(1)
    expect(mover.zoom).toBeCloseTo((1.1 * 760) / 2200)
  })
  it('takes the step back that there was as a part of that, and nothing jumps', () => {
    mover.hold()
    for (let i = 0; i < 30; i++) {
      mover.drag([20, 0])
      show(1)
    }
    const { zoom, scale } = placeOf()!
    expect(scale).toBeLessThan(0.9)
    // The second finger comes. Until it is clear what they mean, all of that stays.
    mover.hold(true)
    const under = underAt(spot)
    for (let i = 0; i < 9; i++) {
      mover.drag([0, 1])
      show(1)
    }
    expect(mover.scale).toBe(scale)
    close(seenAt(under), [spot[0], spot[1] - 9 * scale], 1)
    mover.drag([0, -9])
    mover.pinch(1, spot)
    show(1)
    close(seenAt(under), spot)
    const now = placeOf()!
    expect(now.zoom * now.scale).toBeCloseTo(zoom * scale)
    expect(now.scale).toBe(1)
    // Nobody steps back again while there are two fingers on it.
    for (let i = 0; i < 30; i++) {
      mover.drag([20, 0])
      show(1)
    }
    expect(mover.scale).toBe(1)
  })
  it('steps closer again after two fingers that only moved it', () => {
    mover.hold()
    for (let i = 0; i < 6; i++) {
      mover.drag([20, 0])
      show(1)
    }
    const { scale } = mover
    expect(scale).toBeLessThan(1)
    mover.hold(true)
    mover.letGo([0, 0])
    show(1)
    expect(mover.scale).toBeGreaterThan(scale)
    show(60)
    expect([mover.scale, mover.zoom]).toEqual([1, 1])
  })
  it('goes through its usual size like through any other', () => {
    mover.hold(true)
    mover.pinch(0.95, spot)
    for (let i = 1; i <= 10; i++) {
      mover.pinch(1.01, spot)
      show(1)
      expect(mover.zoom).toBeCloseTo(0.95 * 1.01 ** i)
    }
  })
  it('is made larger by a wheel around the pointer, a little slowly', () => {
    const under = underAt(spot)
    mover.enlarge(1.2, spot, 40)
    mover.enlarge(1.2, spot, 40)
    show(4)
    expect(mover.zoom).toBeLessThan(1.4)
    close(seenAt(under), spot, 0)
    show(60)
    expect(mover.zoom).toBeCloseTo(1.44)
    close(seenAt(under), spot, 0)
  })
  it('goes on from what is seen when a trackpad pushes it and then makes it larger', () => {
    for (let i = 0; i < 14; i++) {
      mover.push([40, 0], 60)
      show(1)
    }
    const seen = () => mover.zoom * mover.scale
    let was = seen()
    expect(was).toBeLessThan(0.95)
    // It tells of both by turns.
    for (let i = 0; i < 10; i++) {
      mover.enlarge(1.02, spot, 0)
      show(1)
      expect(seen()).toBeCloseTo(was * 1.02, 3)
      was = seen()
      mover.push([90, 0], 60)
      show(3)
      expect(seen()).toBeCloseTo(was, 3)
    }
    show(80)
    mover.push([400, 0], 60)
    show(8)
    expect(mover.scale).toBeLessThan(1)
  })
  it('gets as close as it was going to, also when it is moved on the way', () => {
    mover.enlarge(0.5, spot, 0)
    show(20)
    mover.front = () => [2300, 1600]
    mover.come(spot)
    show(8)
    mover.push([0, 1], 60)
    expect(mover.goal).toBe(1)
    show(80)
    expect(mover.zoom).toBe(1)
    // And where it was going to, but for that one pixel.
    expect(scrolled()).toEqual([300, 101])
  })
  it('has its usual size again after as many steps back as forth', () => {
    for (const by of [0.8, 0.8, 1.25, 1.25]) {
      mover.enlarge(by, spot, 0)
      show(1)
    }
    expect(mover.zoom).toBe(1)
  })
  it('comes back with the finger after it got larger beside the fingers', () => {
    mover.enlarge(0.4, [400, 300], 0)
    mover.push([0, -9000], 1)
    show(80)
    mover.hold(true)
    // They are on the bare wall over it, and it goes away from there as far as it can.
    mover.pinch(2.5, [400, 10])
    show(1)
    const [, held] = mover.at
    mover.letGo([0, 0])
    show(80)
    expect(mover.at[1] - held).toBeCloseTo(100, -1)
  })
  it('is as large the next time, unless that was only to see all of it', () => {
    mover.enlarge(1.3, spot, 0)
    expect(mover.later).toBeCloseTo(1.3)
    mover.enlarge(0.4, spot, 0)
    expect(mover.later).toBe(1)
  })
  it('goes back to its usual size in front of the spot that is pressed', () => {
    mover.enlarge(0.5, spot, 0)
    show(1)
    expect(mover.isSmall).toBe(true)
    const under = underAt(spot)
    // What is in front of the reader is in the middle.
    mover.front = ([x, y]) => [x - 500, y - 450]
    mover.come(spot)
    show(90)
    expect(mover.zoom).toBe(1)
    close(seenAt(under), [400, 350], 0)
  })
  it('goes to a line with the pen, wherever a phone looks for that on the way', () => {
    mover.enlarge(2, spot, 0)
    show(1)
    mover.goToPen([2100, 1600], 1.2)
    expect(mover.goal).toBe(1.2)
    show(10)
    // It scrolls to where the line was, once its keyboard is there.
    view.scrollLeft += 80
    view.scrollTop += 30
    show(60)
    expect(mover.zoom).toBe(1.2)
    expect(scrolled()).toEqual([100, 130])
  })
  it('stays on the screen, and comes back there from beyond the end', () => {
    mover.enlarge(0.4, spot, 0)
    show(1)
    mover.hold()
    mover.drag([-2000, -2000])
    show(1)
    mover.letGo([0, 0])
    show(200)
    const [left, top] = seenAt([0, 0])
    expect(left).toBeLessThan(620)
    expect(top).toBeLessThan(540)
  })
  it('is not touched while the reader is on the way to the shelf', () => {
    view.room = {}
    mover.enlarge(2, spot, 0)
    mover.hold()
    mover.pinch(2, spot)
    mover.come(spot)
    show(3)
    expect(mover.zoom).toBe(1)
    // They have come to the board, and the same two fingers are still there.
    view.room = null
    mover.pinch(1.2, spot)
    show(1)
    expect(mover.zoom).toBeCloseTo(1.2)
    mover.letGo([0, 0])
  })
})
