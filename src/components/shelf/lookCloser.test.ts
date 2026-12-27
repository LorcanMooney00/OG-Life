import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeHost, FakeRoom, show } from './fakes/fakeShelf'
import { lookCloser } from './lookCloser'

type Spot = [x: number, y: number]

let page: EventTarget
let host: FakeHost
let room: FakeRoom
let shelf: ReturnType<typeof lookCloser>
let now = 0
const [turn, arrived] = [vi.fn(), vi.fn()]
const size = () => 1 / room.seen().far

beforeEach(() => {
  vi.useFakeTimers()
  page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('innerWidth', 393)
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('PointerEvent', Event)
  now = 1000
  turn.mockClear()
  arrived.mockClear()
  host = new FakeHost()
  room = new FakeRoom()
  begin()
})
afterEach(() => {
  shelf.stop()
  vi.runAllTimers()
  vi.useRealTimers()
})
function begin() {
  const told = { moved: () => {}, arrived, turn }
  shelf = lookCloser(host as unknown as HTMLElement, room.scene, told)
}

/** What is under a finger: the shelves, or something on them. */
const on = (name: string) => ({
  closest: (what: string) => (what.includes(name) ? {} : null),
})
const [books, album] = [on('.book-slot'), on('.shelf-album')]
/** The page hears of it first, and then the shelf, as long as nobody keeps it. */
function send(type: string, more: object, target: object = host) {
  const event = Object.assign(new Event(type, { cancelable: true }), more)
  Object.defineProperty(event, 'timeStamp', { value: now })
  Object.defineProperty(event, 'target', { value: target })
  page.dispatchEvent(event)
  if (!event.cancelBubble) host.dispatchEvent(event)
  return event
}
const point = (
  type: string,
  id: number,
  [x, y]: Spot,
  target?: object,
  pointerType = 'touch',
) =>
  send(
    type,
    {
      ...{ clientX: x, clientY: y, pointerId: id, isPrimary: id === 1 },
      ...{ button: 0, buttons: 1, detail: 1, pointerType },
      ...{ width: 20, pressure: 0.5 },
    },
    target,
  )
const touch = (type: string, spots: Spot[], changed: number) => {
  const all = spots.map(([clientX, clientY], i) => ({
    ...{ identifier: i + 1, target: host, clientX, clientY },
  }))
  const isOver = type === 'touchend'
  const touches = isOver ? [] : all
  send(type, { touches, changedTouches: all.slice(changed) })
}
/** Two fingers go from there to there in ten steps, and rest before they leave. */
function pinch(from: [Spot, Spot], to: [Spot, Spot]) {
  from.forEach((spot, i) => {
    point('pointerdown', i + 1, spot)
    touch('touchstart', from.slice(0, i + 1), i)
  })
  const at = (part: number) =>
    from.map((spot, i) =>
      spot.map((n, axis) => n + (to[i][axis] - n) * part),
    ) as [Spot, Spot]
  for (let step = 1; step <= 10; step++) {
    now += 16
    const spots = at(step / 10)
    spots.forEach((spot, i) => point('pointermove', i + 1, spot))
    touch('touchmove', spots, 0)
    show(1)
  }
  now += 200
  touch('touchend', at(1), 0)
  to.forEach((spot, i) => point('pointerup', i + 1, spot))
  show()
}
const larger = () =>
  pinch(
    [
      [150, 400],
      [240, 400],
    ],
    [
      [120, 400],
      [270, 400],
    ],
  )
const smaller = () =>
  pinch(
    [
      [30, 300],
      [360, 500],
    ],
    [
      [150, 380],
      [240, 440],
    ],
  )
/** One finger goes so far in ten steps, and rests there. */
function swipe([x, y]: Spot) {
  const from: Spot = [196, 420]
  point('pointerdown', 1, from)
  for (let step = 1; step <= 10; step++) {
    now += 30
    point('pointermove', 1, [
      from[0] + (x * step) / 10,
      from[1] + y * step * 0.1,
    ])
    show(1)
  }
  now += 200
  point('pointerup', 1, [from[0] + x, from[1] + y])
  point('click', 1, [from[0] + x, from[1] + y])
  show()
}
/** Whether a tap gets through to what is there, or a click with a `mouse`. */
function tap(spot: Spot, on?: object, by?: string) {
  now += 1000
  vi.runAllTimers()
  for (const type of ['pointerdown', 'pointerup']) point(type, 1, spot, on, by)
  const { defaultPrevented } = point('click', 1, spot, on)
  show()
  return !defaultPrevented
}
const press = (key: string, more = {}) =>
  send('keydown', { key, ...more }, { closest: () => null })
const turned = (more: object) =>
  send('wheel', {
    ...{ deltaX: 0, deltaY: 0, deltaMode: 0, clientX: 196, clientY: 426 },
    ...{ ctrlKey: false, metaKey: false, ...more },
  })

describe('at the usual size', () => {
  it('goes along the shelf with one finger, however crooked that is', () => {
    swipe([-150, 40])
    expect(shelf.isFree()).toBe(false)
    expect(room.gaze.at[0]).toBeGreaterThan(0.3)
    expect(room.gaze).toMatchObject({ off: [0, 0], size: 1, isFree: false })
    expect(room.gaze.at[1]).toBe(0)
  })
  it('goes from shelf to shelf, and tells what is there', () => {
    swipe([0, -200])
    expect(room.gaze.at).toEqual([0, 1])
    expect(arrived).toHaveBeenLastCalledWith([0, 1])
    press('ArrowRight')
    show()
    expect(arrived).toHaveBeenLastCalledWith([1, 1])
    turned({ deltaY: -30 })
    show()
    expect(room.gaze.at).toEqual([1, 0])
  })
  it('goes on from the same place once a device has given the graphics back', () => {
    swipe([0, -200])
    press('ArrowRight')
    // It was still on the way when they were gone.
    show(2)
    shelf.stop()
    arrived.mockClear()
    begin()
    show()
    expect(arrived).toHaveBeenCalledExactlyOnceWith([1, 1])
    expect(room.gaze).toMatchObject({ at: [1, 1], size: 1, isFree: false })
    press('ArrowUp')
    show()
    expect(room.gaze.at).toEqual([1, 0])
  })
  it('is so again when two fingers have hardly changed it', () => {
    pinch(
      [
        [100, 400],
        [300, 400],
      ],
      [
        [98, 408],
        [304, 408],
      ],
    )
    expect(shelf.isFree()).toBe(false)
    // It stays where they left it, until somebody goes on.
    const { off } = room.gaze
    expect(Math.abs(off[1])).toBeGreaterThan(3)
    swipe([0, -200])
    expect(room.gaze.at).toEqual([0, 1])
    expect(room.gaze).toMatchObject({ off: [0, 0], size: 1 })
  })
})

describe('at any other size', () => {
  it('is as large as two fingers make it, and moves in any direction then', () => {
    larger()
    expect(size()).toBeGreaterThan(1.4)
    expect(shelf.isFree()).toBe(true)
    const was = room.seen()
    swipe([-60, 90])
    const is = room.seen()
    expect(is.far).toBeCloseTo(was.far)
    // The first step only told that it is a swipe.
    expect((is.x - was.x) / is.far).toBeCloseTo(54, -1)
    expect((is.y - was.y) / is.far).toBeCloseTo(81, -1)
  })
  it('takes a finger from the book that it is on', () => {
    larger()
    expect(host.held).toEqual([1, 2])
    host.held = []
    swipe([-60, 0])
    expect(host.held).toContain(1)
  })
  it('goes on with a wheel and with the arrows', () => {
    larger()
    const { x, y } = room.seen()
    turned({ deltaX: 60 })
    show()
    expect(room.seen().x).toBeGreaterThan(x + 20)
    press('ArrowDown')
    show()
    expect(room.seen().y).toBeLessThan(y - 15)
    expect(shelf.isFree()).toBe(true)
  })
  it('gets no smaller than from the usual places where nothing is drawn around it', () => {
    room.beside = undefined
    smaller()
    smaller()
    expect(size()).toBeCloseTo(0.82)
    for (let i = 0; i < 4; i++) {
      press('-')
      show()
    }
    expect(size()).toBeCloseTo(0.82)
    larger()
    expect(size()).toBeGreaterThan(1.1)
  })
  it('opens a book with a click, however small that is, and the album with a tap', () => {
    smaller()
    expect(size()).toBeLessThan(0.4)
    expect(tap([190, 400], books, 'mouse')).toBe(true)
    expect(tap([190, 520], album)).toBe(true)
    expect(shelf.isFree()).toBe(true)
  })
  it('walks up to small books for a finger, which may be on the wrong one', () => {
    smaller()
    expect(tap([190, 400], books)).toBe(false)
    expect(shelf.isFree()).toBe(false)
    expect(size()).toBeCloseTo(1)
    // Not right there, as Node never stops ignoring the second tap.
    expect(tap([240, 400], books)).toBe(true)
    larger()
    expect(tap([240, 400], books)).toBe(true)
  })
  it('walks up to what else is tapped on a small one, and presses nothing', () => {
    smaller()
    expect(arrived).not.toHaveBeenCalled()
    const spot: Spot = [196, 400 + 520 * size()]
    const [across, up] = room.under(spot)
    expect(room.scene.whereIs(...spot)).toEqual([0, 1])
    expect(Math.hypot(across, up + 540)).toBeLessThan(120)
    expect(tap(spot)).toBe(false)
    expect(shelf.isFree()).toBe(false)
    expect(arrived).toHaveBeenLastCalledWith([0, 1])
    expect(size()).toBeCloseTo(1 / room.from([0, 1]).far, 3)
  })
  it('shows a mouse what a click does there, for as long as it does that', () => {
    smaller()
    point('pointermove', 1, [40, 700])
    expect(host.has).toEqual(new Set(['data-small', 'data-free']))
    room.board = -Infinity
    point('pointermove', 1, [40, 700])
    expect(host.has).toContain('data-whiteboard')
    shelf.stop()
    expect(host.has.size).toBe(0)
  })
  it('walks up to that also for somebody who taps twice', () => {
    smaller()
    const spot: Spot = [196, 400 + 520 * size()]
    now += 1000
    vi.runAllTimers()
    for (const pictures of [6, 200]) {
      for (const type of ['pointerdown', 'pointerup', 'click'])
        point(type, 1, spot)
      now += 16 * pictures
      show(pictures)
    }
    expect(shelf.isFree()).toBe(false)
    expect(room.gaze.at).toEqual([0, 1])
    expect(size()).toBeCloseTo(1 / room.from([0, 1]).far, 3)
  })
  it('stops under a finger while it glides', () => {
    larger()
    now += 1000
    press('ArrowDown')
    show(3)
    point('pointerdown', 1, [196, 420])
    const { y } = room.seen()
    show()
    expect(room.seen().y).toBeCloseTo(y, 0)
    point('pointerup', 1, [196, 420])
    expect(point('click', 1, [196, 420], books).defaultPrevented).toBe(true)
  })
  it('looks at another place at the size that a larger one has', () => {
    larger()
    const was = size()
    expect(tap([196, 830])).toBe(true)
    expect(shelf.tapped(196, 830)).toBe(true)
    show()
    expect(size()).toBeCloseTo(was)
    expect(arrived).toHaveBeenLastCalledWith([0, 1])
    // That is what is looked at now.
    expect(shelf.tapped(196, 430)).toBe(false)
  })
  it('turns to the board with a tap on that', () => {
    smaller()
    room.board = 900
    expect(room.under([380, 400])[0]).toBeLessThan(900)
    swipe([-120, 0])
    const [across] = room.under([380, 400])
    expect(across).toBeGreaterThan(900)
    expect(tap([380, 400])).toBe(false)
    expect(turn).toHaveBeenCalledOnce()
  })
  it('builds on the picture that a larger one has in the middle', () => {
    larger()
    swipe([0, -200])
    swipe([0, -200])
    swipe([0, -200])
    // Halfway between two of the usual places, but with only one picture in sight.
    expect(room.scene.whereIs(196, 426)).toEqual([0, 1])
    expect(arrived).toHaveBeenLastCalledWith([0, 1])
    expect(shelf.tapped(196, 426)).toBe(false)
  })
  it('stays like that while the reader is at the board', () => {
    smaller()
    const was = room.seen()
    shelf.stop()
    room.isAway = true
    begin()
    expect(shelf.isFree()).toBe(true)
    show(3)
    room.isAway = false
    show()
    expect(room.seen().x).toBeCloseTo(was.x)
    expect(room.seen().far).toBeCloseTo(was.far)
    swipe([-60, 0])
    expect(room.seen().x).toBeGreaterThan(was.x + 50)
  })
})

describe('keys', () => {
  it('make it larger and smaller, and usual again', () => {
    press('+')
    show()
    expect(size()).toBeCloseTo(1.25)
    press('-')
    show()
    expect(size()).toBeCloseTo(1)
    expect(shelf.isFree()).toBe(false)
    for (let i = 0; i < 4; i++) {
      press('-')
      show()
    }
    expect(size()).toBeCloseTo(0.8 ** 4)
    press('0')
    show()
    expect(shelf.isFree()).toBe(false)
    expect(size()).toBeCloseTo(1, 3)
  })
  it('do so with a wheel as well', () => {
    for (const held of ['ctrlKey', 'metaKey']) {
      const was = size()
      expect(turned({ deltaY: -60, [held]: true }).defaultPrevented).toBe(true)
      show()
      expect(size()).toBeGreaterThan(was * 1.05)
    }
  })
  it('ask for the shelf like two fingers do, on the way from the board', () => {
    room.isAway = true
    const ways = [
      larger,
      () => turned({ deltaY: -9, ctrlKey: true }),
      () => press('+'),
    ]
    for (const way of ways) {
      room.hurry.mockClear()
      way()
      expect(room.hurry).toHaveBeenCalled()
    }
    expect(size()).toBe(1)
    room.isAway = false
    turned({ deltaY: -9, ctrlKey: true })
    show()
    expect(size()).toBeCloseTo(Math.exp(0.09))
  })
  it('are for the list over the shelves while that is open', () => {
    host.querySelector = () => ({}) as never
    press('+')
    turned({ deltaY: -60, ctrlKey: true })
    larger()
    show()
    expect(size()).toBe(1)
    expect(shelf.isFree()).toBe(false)
  })
})
