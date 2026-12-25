import { describe, expect, it, vi } from 'vitest'
import type { Way } from '../../scene/gaze'
import { lookAround } from './lookAround'

vi.stubGlobal('window', new EventTarget())

/** The shelves, and where somebody looked in turn. */
function shelves() {
  const host = Object.assign(new EventTarget(), {
    ...{ clientWidth: 390, clientHeight: 844 },
    ...{ querySelector: () => null, closest: () => null },
    setPointerCapture: () => {},
  })
  const seen: string[] = []
  let last: { way: Way; held?: boolean } = { way: [0, 0] }
  lookAround(host as unknown as HTMLElement, {
    look: (way, held) => (last = { way, held }),
    reach: () => ({ across: 380, down: [0, 500, 1000] }),
    arrived: (at) => seen.push(at.join()),
  })
  const send = (type: string, at: number, more: object) => {
    const event = new Event(type)
    Object.defineProperty(event, 'timeStamp', { value: at })
    host.dispatchEvent(Object.assign(event, more))
  }
  /** What a trackpad says 60 times a second, and when it is done. */
  const push = (from: number, rows: number[]) => {
    rows.forEach((deltaY, i) =>
      send('wheel', from + i * 16, { deltaX: 0, deltaY }),
    )
    return from + rows.length * 16
  }
  return { seen, send, push, last: () => last }
}
const even = [
  3, 5, 7, 10, 14, 19, 25, 32, 40, 47, 52, 55, 55, 52, 46, 38, 30, 22,
]
const runOut = Array.from({ length: 80 }, (_, i) => Math.ceil(120 * 0.95 ** i))

describe('looking around with a trackpad', () => {
  it('takes one step for a swipe, however evenly it gathers speed', () => {
    const { seen, push } = shelves()
    push(5000, even)
    expect(seen).toEqual(['0,1'])
  })
  it('takes no second one for the run-out, and one for the next swipe', () => {
    const { seen, push } = shelves()
    const end = push(5000, [20, 60, ...runOut])
    expect(seen).toEqual(['0,1'])
    push(end, even)
    expect(seen).toEqual(['0,1', '0,2'])
    push(
      end + 1000,
      even.map((by) => -by),
    )
    expect(seen).toEqual(['0,1', '0,2', '0,1'])
  })
})

it('lets a second finger do nothing', () => {
  const { seen, send, last } = shelves()
  const finger = (pointerId: number, clientX: number) => ({
    ...{ pointerId, isPrimary: pointerId === 1, buttons: 1 },
    ...{ clientX, clientY: 400 },
  })
  send('pointerdown', 0, finger(1, 100))
  send('pointermove', 20, finger(1, 220))
  expect(last().held).toBe(true)
  send('pointerdown', 30, finger(2, 300))
  send('pointerup', 40, finger(1, 260))
  expect([seen, last().way]).toEqual([['-1,0'], [-1, 0]])
})
