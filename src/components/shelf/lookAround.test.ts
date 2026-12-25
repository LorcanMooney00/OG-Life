import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Motion, Way } from '../../scene/gaze'
import { lookAround } from './lookAround'

vi.stubGlobal('window', new EventTarget())

/** The shelves, and where somebody looked in turn. */
function shelves() {
  const host = Object.assign(new EventTarget(), {
    querySelector: () => null,
    closest: () => null,
    setPointerCapture: () => {},
  })
  const seen: string[] = []
  let last: { way: Way; motion?: Motion } = { way: [0, 0] }
  let onItsWay: Way | undefined
  let pointerType = 'touch'
  const { tapped } = lookAround(host as unknown as HTMLElement, {
    look: (way, motion) => (last = { way, motion }),
    view: () => onItsWay ?? last.way,
    // Every place is as wide as the screen here.
    whereIs: (x, y) => [
      Math.round(last.way[0] + (x - 195) / 390) + 0,
      Math.round(last.way[1] + (y - 422) / 844) + 0,
    ],
    reach: () => ({ across: 300, down: [0, 500, 1000] }),
    arrived: (at) => seen.push(at.join()),
  })
  const send = (type: string, at: number, more: object) => {
    const event = new Event(type, { cancelable: true })
    Object.defineProperty(event, 'timeStamp', { value: at })
    host.dispatchEvent(Object.assign(event, more))
    return event
  }
  /** What a trackpad says 60 times a second, and when it is done. */
  const push = (from: number, rows: number[], axis: 'deltaX' | 'deltaY') => {
    rows.forEach((by, i) =>
      send('wheel', from + i * 16, { deltaX: 0, deltaY: 0, [axis]: by }),
    )
    return from + rows.length * 16
  }
  const finger = (type: string, at: number, x: number, y = 400, id = 1) =>
    send('pointer' + type, at, {
      ...{ pointerId: id, isPrimary: id === 1, buttons: 1 },
      ...{ clientX: x, clientY: y, pointerType },
    })
  /** Whether a press without a swipe gets through to what is there. */
  const press = (type = 'touch') => {
    pointerType = type
    finger('down', 9000, 200)
    finger('up', 9040, 200)
    pointerType = 'touch'
    return !send('click', 9041, { detail: 1 }).defaultPrevented
  }
  /** Goes `far` in ten moves of `pace` ms, and is lifted `rest` ms after. */
  const swipe = (far: number, pace: number, rest = 0, down = 0) => {
    finger('down', 0, 200)
    for (let i = 1; i <= 10; i++)
      finger('move', i * pace, 200 + (far * i) / 10, 400 + (down * i) / 10)
    finger('up', 10 * pace + rest, 200 + far, 400 + down)
  }
  const late = (way?: Way) => void (onItsWay = way)
  return {
    send,
    seen,
    push,
    swipe,
    finger,
    press,
    tapped,
    late,
    last: () => last,
  }
}
const even = [
  3, 5, 7, 10, 14, 19, 25, 32, 40, 47, 52, 55, 55, 52, 46, 38, 30, 22,
]
const runOut = Array.from({ length: 80 }, (_, i) => Math.ceil(120 * 0.95 ** i))

const back = (rows: number[]) => rows.map((by) => -by)

describe('along a shelf', () => {
  it('goes as far as the finger, and stays there when that rests', () => {
    const { swipe, last, seen } = shelves()
    swipe(130, 30, 200)
    // The first 13 only told which way it goes.
    expect(last().way[0]).toBeCloseTo(-117 / 300)
    expect(seen).toEqual([])
    swipe(-60, 30, 200)
    expect(last().way[0]).toBeCloseTo(-69 / 300)
  })
  it('is straightened when it is nearly at the books or at a picture', () => {
    const { swipe, last, seen } = shelves()
    swipe(50, 30, 200)
    expect(last().way).toEqual([0, 0])
    swipe(290, 30, 200)
    expect(last().way).toEqual([-1, 0])
    expect(seen).toEqual(['-1,0'])
  })
  it('glides on after a flick, but never past the books', () => {
    const { swipe, last } = shelves()
    swipe(60, 10)
    const [across] = last().way
    expect(across).toBeLessThan(-0.6)
    expect(last().motion!.glide).toBeGreaterThan(80)
    swipe(120, 10)
    expect(last().way).toEqual([-1, 0])
    swipe(-250, 6)
    expect(last().way).toEqual([0, 0])
    swipe(-250, 6)
    expect(last().way).toEqual([1, 0])
  })
  it('goes on from where it was heading with the next flick', () => {
    const { swipe, last, late } = shelves()
    swipe(120, 10)
    swipe(-120, 10)
    expect(last().way).toEqual([0, 0])
    late([-0.05, 0])
    swipe(-120, 10)
    expect(last().way).toEqual([1, 0])
  })
  it('stands straight again on the next shelf', () => {
    const { swipe, last, seen } = shelves()
    swipe(130, 30, 200)
    swipe(0, 12, 0, -200)
    expect(last().way).toEqual([0, 1])
    expect(seen).toEqual(['0,1'])
  })
  it('is back within its ends when a swipe is broken off', () => {
    const { swipe, finger, last } = shelves()
    swipe(290, 30, 200)
    finger('down', 0, 100)
    finger('move', 20, 120)
    finger('move', 40, 380)
    expect(last().way[0]).toBeLessThan(-1)
    finger('cancel', 50, 380)
    expect(last().way).toEqual([-1, 0])
  })
  it('lets a second finger do nothing', () => {
    const { finger, last, seen } = shelves()
    finger('down', 0, 100)
    finger('move', 20, 115)
    finger('move', 40, 220)
    expect(last().motion).toEqual({ held: true })
    finger('down', 50, 300, 400, 2)
    finger('move', 60, 260)
    finger('up', 61, 260)
    expect([seen, last().way]).toEqual([['-1,0'], [-1, 0]])
  })
  it('looks at whatever is tapped, and says when that is there already', () => {
    const { swipe, tapped, last } = shelves()
    swipe(130, 30, 200)
    // Most of what is in sight are the books.
    expect([tapped(380, 400), last().way]).toEqual([true, [0, 0]])
    expect(tapped(200, 400)).toBe(false)
    swipe(130, 30, 200)
    expect([tapped(20, 400), last().way]).toEqual([true, [-1, 0]])
    expect(tapped(200, 400)).toBe(false)
  })
})

describe('with a trackpad', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  it('scrolls along a shelf, and is straightened once it is quiet', () => {
    const { push, last } = shelves()
    push(5000, [10, 40, 50, 20], 'deltaX')
    expect(last().way[0]).toBeCloseTo(0.4)
    push(6000, [20, 60, 70], 'deltaX')
    expect(last().way[0]).toBeCloseTo(0.9)
    vi.runAllTimers()
    expect(last().way).toEqual([1, 0])
    push(7000, back(runOut), 'deltaX')
    expect(last().way).toEqual([0, 0])
  })
  it('knows the way of a push that begins crooked, or that turns', () => {
    const { send, push, last } = shelves()
    send('wheel', 5000, { deltaX: 1, deltaY: 1 })
    push(5016, even, 'deltaY')
    expect(last().way).toEqual([0, 1])
    const end = push(7000, [30, 40, 50, 30], 'deltaX')
    expect(last().way[0]).toBeCloseTo(0.5)
    push(end + 80, back(even), 'deltaY')
    expect(last().way).toEqual([1, 0])
  })
  it('lets go of the straightening for a finger or a key', () => {
    const { finger, push, last } = shelves()
    push(5000, [10, 40, 50, 20], 'deltaX')
    finger('down', 5070, 200)
    finger('move', 5080, 180)
    finger('move', 5100, 150)
    vi.runAllTimers()
    expect(last().motion).toEqual({ held: true })
    expect(last().way[0]).toBeCloseTo(0.5)
  })
  it('lets a mouse click on what still glides, and a finger only stop it', () => {
    const { swipe, press, late } = shelves()
    swipe(120, 10)
    late([-0.8, 0])
    expect([press(), press('mouse')]).toEqual([false, true])
  })
  it('takes one step down for a push, however evenly it gathers speed', () => {
    const { seen, push } = shelves()
    push(5000, even, 'deltaY')
    expect(seen).toEqual(['0,1'])
  })
  it('takes no second one for the run-out, and one for the next push', () => {
    const { seen, push } = shelves()
    const end = push(5000, [20, 60, ...runOut], 'deltaY')
    expect(seen).toEqual(['0,1'])
    push(end, even, 'deltaY')
    expect(seen).toEqual(['0,1', '0,2'])
    push(end + 1000, back(even), 'deltaY')
    expect(seen).toEqual(['0,1', '0,2', '0,1'])
  })
})
