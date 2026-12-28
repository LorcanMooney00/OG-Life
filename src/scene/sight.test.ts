import { describe, expect, it } from 'vitest'
import { SHELF } from './bookLamp'
import { buildBookcase } from './bookcase'
import { QUARTER, seenAt, STRAIGHT_AHEAD } from './eyes'
import { place, type Point } from './geometry'
import { hang, lampWay } from './light/lamp'
import { eyeAt, type Renderer } from './renderer'
import { SOME_ROOM } from './room/plan'
import { onBookcase } from './room/shelfLight'
import { isInSight, isOn, isOnBox, matters } from './sight'
import { hungIn } from './size'
import { seenFrom, seesPast } from './view'
import { atShelf, eyesFor } from './walk'

describe.each([
  [390, 844],
  [320, 568],
  [844, 390],
  [820, 1180],
  [1440, 900],
  [3440, 1440],
])('what matters to a picture of %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const screen = { width, height, eye, ...STRAIGHT_AHEAD }
  const renderer = { ...screen, solid: () => {} } as never as Renderer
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
      return matters({ ...screen, low }, model, room, extent)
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

  it('is all of the screen for a bookcase that nobody sees past', () => {
    const { end, crown, foot } = room
    const whole = { left: -end, right: end, top: crown, foot }
    const ways = [-1, -0.5, 0, 0.5, 1].flatMap((across) =>
      room.rows.flatMap((_, down) =>
        [1, 1.4, 2].map((size) => ({ at: [across, down] as const, size })),
      ),
    )
    let count = 0
    for (const way of ways) {
      const seen = seenFrom(room, { ...way, off: [0, 0] }, eye)
      if (seesPast(whole, seen, screen)) continue
      count++
      const { at, ...aim } = atShelf(seen, screen)
      const [looks, shift] = [{ ...screen, ...aim }, eyesFor(at, eye)]
      for (const left of [0, width])
        expect(isOn(looks, hungIn(room, 1), shift, [left, height / 2])).toBe(
          true,
        )
    }
    // They hardly ever do, from the usual places.
    expect(count).toBeGreaterThan(ways.length / 2)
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

describe('a box in the room', () => {
  const screen = { width: 400, height: 800, eye: 1000, ...STRAIGHT_AHEAD }
  const box = (x: number, y: number, z: number): [Point, Point] => [
    [x - 50, y - 50, z - 50],
    [x + 50, y + 50, z + 50],
  ]
  const none: Point = [0, 0, 0]

  it('is in sight for whoever looks that way', () => {
    // The eyes are a thousand in front of the middle of the room.
    const [ahead, beside] = [box(0, 0, 0), box(2000, 0, 1000)]
    expect(isInSight(screen, ...ahead)).toBe(true)
    expect(isInSight(screen, ...beside)).toBe(false)
    const turned = { ...screen, turned: QUARTER }
    expect(isInSight(turned, ...ahead)).toBe(false)
    expect(isInSight(turned, ...beside)).toBe(true)
    // Behind them nothing is, wherever that would be on the screen.
    expect(isInSight(screen, ...box(0, 0, 2000))).toBe(false)
  })

  it('is more in sight through a wide lens, or with the picture moved', () => {
    const [aside, below] = [box(320, 0, 0), box(0, -620, 0)]
    expect(isInSight(screen, ...aside)).toBe(false)
    expect(isInSight({ ...screen, lens: 0.5 }, ...aside)).toBe(true)
    expect(isInSight({ ...screen, aside: 200 }, ...aside)).toBe(true)
    expect(isInSight(screen, ...below)).toBe(false)
    expect(isInSight({ ...screen, low: 300 }, ...below)).toBe(true)
  })

  it('is pressed on its front, or on the side that one sees', () => {
    const [from, to] = box(-300, 0, 0)
    const turned = { ...screen, turned: -0.29 }
    const isOn = (left: number) => isOnBox(turned, from, to, none, [left, 400])
    const [far, near] = [to, [to[0], 0, from[2]] as Point].map(
      (at) => seenAt(turned, at).left,
    )
    // Its right side is further to the right at the back.
    expect(near).toBeGreaterThan(far)
    expect(isOn(far - 5)).toBe(true)
    expect(isOn((far + near) / 2)).toBe(true)
    expect(isOn(near + 5)).toBe(false)
    expect(isOnBox(turned, from, to, [0, 200, 0], [far - 5, 400])).toBe(false)
  })
})
