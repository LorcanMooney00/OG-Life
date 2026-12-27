import { describe, expect, it } from 'vitest'
import { buildBookcase } from './bookcase'
import { place, type Point } from './geometry'
import { hang, lampWay } from './light/lamp'
import { eyeAt, type Renderer } from './renderer'
import { SOME_ROOM } from './room/plan'
import { onBookcase } from './room/shelfLight'
import { SHELF } from './shelf'
import { matters } from './sight'
import { hungIn } from './size'

describe.each([
  [390, 844],
  [320, 568],
  [844, 390],
  [820, 1180],
  [1440, 900],
  [3440, 1440],
])('what matters to a picture of %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const renderer = { width, height, eye, solid: () => {} } as never as Renderer
  const room = buildBookcase(renderer)
  /** Whether something small does that is so far from the middle of the room. */
  const isTaken = (
    x: number,
    y: number,
    moved: Point = [0, 0, 0],
    back?: number,
  ) => {
    const extent = { left: x - 1, right: x + 1, low: y - 1, high: y + 1 }
    return matters(renderer, place(moved), room, extent, back)
  }
  /** So much of the wall is in sight to either side, and up and down. */
  const [w, h] = [width / 2, height / 2].map(
    (n) => (n * (eye - room.rear)) / eye,
  )

  it('is all that is in sight, as far back as the wall', () => {
    for (const x of [-w, 0, w])
      for (const y of [-h, 0, h]) expect(isTaken(x, y)).toBe(true)
    expect(isTaken(w + 2, 0)).toBe(false)
    expect(isTaken(0, -h - 2)).toBe(false)
  })

  it('is more for a reader who has stepped back', () => {
    expect(isTaken(1.5 * w, -1.5 * h)).toBe(false)
    expect(isTaken(1.5 * w, -1.5 * h, [0, 0, -eye])).toBe(true)
  })

  it('is further down for a reader who looks down', () => {
    const [low, model] = [height / 4, place([0, 0, 0])]
    const isIn = (y: number) => {
      const extent = { left: -1, right: 1, low: y - 1, high: y + 1 }
      return matters({ width, height, eye, low }, model, room, extent)
    }
    expect(isIn(-1.5 * h)).toBe(true)
    expect(isIn(-1.5 * h - 3)).toBe(false)
    // Over what they see something may still throw its shadow down there.
    expect(isIn(0.5 * h + 200 * room.k)).toBe(true)
    expect(isIn(0.5 * h + 260 * room.k)).toBe(false)
  })

  it('is nothing out of sight to the right or below, from in front of the shelves', () => {
    // Their lamp throws a shadow further that way than one looks past the edge.
    const lamp = lampWay(SHELF)
    expect(-lamp[0] / lamp[2]).toBeGreaterThan(width / 2 / eye)
    expect(lamp[1] / lamp[2]).toBeGreaterThan(height / 2 / eye)
    const shelf: Point = [0, 0, 0]
    for (const [x, y] of [
      [width / 2 + 2, 0],
      [0, -height / 2 - 2],
    ]) {
      expect(isTaken(x, y, shelf)).toBe(true)
      expect(isTaken(x, y, shelf, 0)).toBe(false)
      // On the other side its shadow falls into the picture.
      expect(isTaken(-x, -y, shelf, 0)).toBe(true)
    }
  })

  it('is whatever throws its shadow into it as well, but nothing further away', () => {
    const size = 0.35
    const { k, end, crown, foot, front, rear } = hungIn(room, size)
    const bookcase = { left: -end, right: end, top: crown, foot, front }
    const floor = foot - 700 * k
    const plan = { ...SOME_ROOM, size, bookcase, k, floor, wall: rear }
    const deep = (front - rear) / size
    for (const isDark of [false, true]) {
      const { lamp } = hang(onBookcase({ ...plan, isDark }, [0, 0, 0]))
      // From the front of the bookcase to the wall, with its soft edge.
      const [right, down] = [-lamp[0], lamp[1]].map(
        (n) => (n / lamp[2] + 0.09) * deep,
      )
      expect(isTaken(-w - right, 0)).toBe(true)
      expect(isTaken(0, h + down)).toBe(true)
      expect(isTaken(-w - 1.5 * down, 0)).toBe(false)
      expect(isTaken(0, h + 1.5 * down)).toBe(false)
    }
  })
})
