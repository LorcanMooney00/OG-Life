import { describe, expect, it } from 'vitest'
import { buildBookcase, type Room } from './bookcase'
import type { Way } from './gaze'
import { Renderer, SEES, seesFrom } from './renderer'
import { hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
import { STRAIGHT, Turn } from './turn'
import { viewFrom } from './view'
import {
  BACK,
  eyesFor,
  movedFor,
  standing,
  viewAt,
  walk,
  type Spot,
  type Standing,
  type View,
} from './walk'

/** How far over the rail the board hangs. */
const ABOVE = 132
/** The tab at the foot of the screen. */
const TAB = 74
/** Phones, upright and on their side, a tablet and wide screens. */
const screens = [
  [390, 844],
  [320, 568],
  [412, 915],
  [844, 390],
  [820, 1180],
  [1280, 800],
  [1440, 900],
  [2560, 1300],
]
/** A board that fits on the screen, one with a long list on it, moved down and to the
 * right, and a wide one that opens left of its middle. */
const boards = [
  { left: 20, top: 77, width: 1050, height: 868 },
  { left: -640, top: -900, width: 1050, height: 2600 },
  { left: -900, top: 77, width: 2600, height: 1150 },
]
const cases = screens.flatMap((size) =>
  boards.map((spot) => [size, spot] as const),
)
/** How large the reader may have it: from all of it in sight up to as large as it gets. */
const zooms = [0.17, 0.2, 0.45, 0.6, 0.8, 1, 1.5, 2]
/** Where one of them is then, if they made it that large around the middle of the screen. */
const pinched = (spot: Spot, zoom: number, [width, height]: number[]) => ({
  ...spot,
  left: width / 2 + zoom * (spot.left - width / 2),
  top: height / 2 + zoom * (spot.top - height / 2),
})
const FRAME = 1000 / 60

/** It takes a moment to build, so there is one for each size. */
const rooms = new Map<string, Room>()
function roomOf(width: number, height: number, eye: number) {
  const size = `${width} by ${height}`
  const renderer = { width, height, eye, solid: () => {} }
  const room = rooms.get(size) ?? buildBookcase(renderer as unknown as Renderer)
  rooms.set(size, room)
  return room
}

function setUp(size: number[], usual = boards[0], zoom = 1) {
  const spot = pinched(usual, zoom, size)
  const [width, height] = size
  const eye = 2.3 * Math.max(height, width * 0.62)
  const room = roomOf(width, height, eye)
  const larger = sizeBeside(room, spot.height)
  const hung = hungIn(room, larger)
  const held = { spot, zoom, above: ABOVE }
  const board = standing(hung, [width, height, eye], held)
  /** Where a point in the room is on the screen, from the middle of that. */
  const at = ({ x, y, far }: View, point: [number, number], z: number) => {
    const near = eye / (eye * far + board.plane - z)
    return [(point[0] - x) * near, (point[1] - y) * near]
  }
  return {
    ...{ width, height, eye, room, hung, larger, board, at, spot },
    from: (way: Way) =>
      viewAt(roomMoved(viewFrom(room, way), eye, larger), board.plane, eye),
    /** The bookcase, as far out as its crown goes, and down to what carries it. */
    bookcase(view: View) {
      const { wide, crown, ahead, rear } = hung
      const [left, top] = at(view, [-wide, crown], ahead)
      const [right] = at(view, [wide, crown], ahead)
      const [, bottom] = at(view, [0, room.under * larger], rear)
      return { left, top, right, bottom }
    },
  }
}
/** Each place in the bookcase that the reader can look at. */
const ways = ({ rows }: Room): Way[] =>
  [-1, 0, 1].flatMap((aside) => rows.map((_, down): Way => [aside, down]))
/** How far the reader has turned in each picture. */
function pictures(from: number, to: number, isStraight = false) {
  const turn = new Turn()
  turn.rest(from)
  turn.go(to, { pace: isStraight ? STRAIGHT : undefined })
  const seen = [from]
  while (turn.step(FRAME)) seen.push(turn.at)
  return [...seen, to]
}
const isSame = (a: View, b: View) => {
  expect(a.x).toBeCloseTo(b.x)
  expect(a.y).toBeCloseTo(b.y)
  expect(a.far).toBeCloseTo(b.far)
}

describe('the way from the books to the board', () => {
  it.each(screens)('begins in front of any shelf on %i by %i', (...size) => {
    const { board, eye, from, larger, room } = setUp(size)
    for (const way of ways(room)) {
      isSame(walk(board, from(way), 0), from(way))
      const there = movedFor(from(way), board.plane, eye)
      const moved = shelfMoved(there, eye, larger)
      viewFrom(room, way).forEach((n, i) => expect(moved[i]).toBeCloseTo(n))
    }
  })

  it.each(screens)(
    'has no wall in sight before that on %i by %i',
    (...size) => {
      const { at, board, eye, height, larger, room, width } = setUp(size)
      const { across, back } = room
      const [k, cap, end, rear] = [room.k, room.cap, room.end, room.rear].map(
        (n) => n * larger,
      )
      // Not even pulled all the way to one side.
      const moved = roomMoved([-1.083 * across, -30, -back], eye, larger)
      const aside = viewAt(moved, board.plane, eye)
      const [inner] = at(aside, [end - 38 * k, 0], rear)
      expect(inner).toBeGreaterThan(width / 2)
      const [, top] = at(aside, [0, cap - 34 * k], 24 * k)
      expect(top).toBeGreaterThan(height / 2)
    },
  )

  it.each(cases)('shows the room first, on %j with %j', (size, spot) => {
    const { at, board, bookcase, from, height, hung, room, width } = setUp(
      size,
      spot,
    )
    for (const way of ways(room)) {
      const view = walk(board, from(way), BACK)
      isSame(view, board.room)
      // All of the bookcase, with some of the wall around it.
      const { left, top, right, bottom } = bookcase(view)
      const some = 0.0499 * Math.min(width, height)
      expect(left).toBeGreaterThan(some - width / 2)
      expect(top).toBeLessThan(height / 2 - some)
      const [begins] = at(view, [board.left, 0], board.plane)
      expect(begins - right).toBeGreaterThan(some / 2)
      // The beginning of the board, and a strip of the floor under both.
      expect(begins).toBeLessThan(0.49 * width)
      const [, floor] = at(view, [0, board.floor], hung.rear)
      expect(floor).toBeLessThan(bottom)
      expect(floor).toBeLessThan((0.5 - 0.82) * height)
      expect(floor).toBeGreaterThan(-height / 2)
    }
  })

  it.each([
    [390, 844],
    [320, 568],
    [412, 915],
  ])('gives the bookcase about half of a phone of %i by %i', (...size) => {
    const { at, board, bookcase, height, hung, width } = setUp(size)
    const { left, right } = bookcase(board.room)
    expect((right - left) / width).toBeGreaterThan(0.4)
    expect((right - left) / width).toBeLessThan(0.55)
    // The reader goes along the wall without a look down at the floor.
    const [, floor] = at(board.whole, [0, board.floor], hung.rear)
    expect(floor).toBeLessThan((0.5 - 0.82) * height)
  })

  it.each([
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ])('shows all of both at once on a laptop of %i by %i', (...size) => {
    const spot = { left: -336, top: 90, width: 2112, height: 688 }
    const { at, board, bookcase, width } = setUp(size, spot)
    const [ends] = at(board.room, [board.left + 2112, 0], board.plane)
    const { left } = bookcase(board.room)
    // With as much of the wall on either side.
    expect(left).toBeGreaterThan(-width / 2)
    expect(ends + left).toBeCloseTo(0)
  })

  it.each(cases)('draws all of the bookcase, on %j with %j', (size, spot) => {
    for (const zoom of zooms) {
      const { board, eye, height, larger, room, width } = setUp(
        size,
        spot,
        zoom,
      )
      for (const view of [board.room, board.page]) {
        const there = movedFor(view, board.plane, eye)
        const z = room.rear + shelfMoved(there, eye, larger)[2]
        const until = seesFrom((eye - z) / eye)
        const { camera } = Renderer.prototype
        const sees = camera.call({ eye, width, height } as Renderer, until)
        // How deep the wall behind it is, where 1 is as far as anything is drawn.
        const deep = (sees[10] * z + sees[14]) / (sees[11] * z + sees[15])
        expect(deep).toBeLessThan(1)
        // Nobody stands any further away than ever who has the board as large.
        if (zoom >= 1) expect(until).toBe(SEES.room)
      }
    }
  })

  it.each(cases)('has nobody look down, on %j with %j', (size, spot) => {
    const { board, from, height, room } = setUp(size, spot)
    for (const way of ways(room))
      for (let turned = 0; turned <= 1; turned += 0.01) {
        const view = walk(board, from(way), turned)
        expect(eyesFor(view, board.floor, height)).toBe(view.y)
      }
  })

  it.each(screens)('stays there for a moment on %i by %i', (...size) => {
    const { board, bookcase, from, height, width } = setUp(size)
    for (const [begin, end] of [
      [0, 1],
      [1, 0],
    ]) {
      const shown = pictures(begin, end).filter((turned) => {
        const view = walk(board, from([0, 0]), turned)
        const { left, top, right } = bookcase(view)
        return left > -width / 2 && right < width / 2 && top < height / 2
      })
      expect(shown.length * FRAME).toBeGreaterThan(300)
    }
  })

  it.each(cases)('ends where the page is, on %j with %j', (size, spot) => {
    const { at, board, bookcase, from, height, width } = setUp(size, spot)
    const view = walk(board, from([0, 0]), 1)
    expect(view.far).toBeCloseTo(1)
    const { left, top, plane } = board
    const [x, y] = at(view, [left, top], plane)
    expect(x).toBeCloseTo(spot.left - width / 2)
    expect(y).toBeCloseTo(height / 2 - spot.top)
    const [right, bottom] = at(
      view,
      [left + spot.width, top - spot.height],
      plane,
    )
    expect(right - x).toBeCloseTo(spot.width)
    expect(y - bottom).toBeCloseTo(spot.height)
    // Nothing of the bookcase is left at the edge.
    expect(bookcase(view).right).toBeLessThan(-width / 2)
  })

  it.each(zooms)('ends there as well if that is %d times as large', (zoom) => {
    for (const [size, usual] of cases) {
      const set = setUp(size, usual, zoom)
      const { at, board, from, height, spot, width } = set
      const view = walk(board, from([0, 0]), 1)
      const { left, top, plane } = board
      const [x, y] = at(view, [left, top], plane)
      expect(x).toBeCloseTo(spot.left - width / 2)
      expect(y).toBeCloseTo(height / 2 - spot.top)
      const corner = [left + spot.width, top - spot.height] as [number, number]
      const [right, bottom] = at(view, corner, plane)
      expect(right - x).toBeCloseTo(spot.width * zoom)
      expect(y - bottom).toBeCloseTo(spot.height * zoom)
    }
  })

  it.each(cases)(
    'is the same as ever at the usual size, on %j with %j',
    (size, spot) => {
      const { board, height, width } = setUp(size, spot)
      const { page, left, top } = board
      // Not a dot of the picture may be another one, so this is not only close to it.
      expect(page.x).toBe(left + width / 2 - spot.left)
      expect(page.y).toBe(top + spot.top - height / 2)
      expect(page.far).toBe(1)
    },
  )

  it.each(zooms)('never goes back again if it is %d times as large', (zoom) => {
    for (const [size, spot] of cases) {
      const { board, from } = setUp(size, spot, zoom)
      const far = pictures(0, 1).map((n) => walk(board, from([0, 0]), n).far)
      const closer = far.findIndex((n, i) => n < far[i - 1] - 1e-6)
      if (closer < 0) continue
      far.slice(closer).forEach((n, i, all) => {
        if (i) expect(n).toBeLessThan(all[i - 1] + 1e-6)
      })
    }
  })

  it.each(cases)('takes over a step back, on %j with %j', (size, spot) => {
    const { board, from } = setUp(size, spot)
    const page = { ...board.page, far: 1 / 0.93 }
    isSame(walk({ ...board, page }, from([0, 0]), 1), page)
  })

  it.each(cases)('hangs over the rail, on %j with %j', (size, spot) => {
    const { board, hung, larger, room } = setUp(size, spot)
    expect(board.top - spot.height).toBeCloseTo(board.rail + ABOVE)
    expect(board.rail).toBeGreaterThan(board.floor)
    // So does the bookcase, as high as the board.
    expect(hung.foot).toBeCloseTo(board.top - spot.height)
    // And what carries it, beside any board that there can be: only on a phone one goes
    // down so much further than the screen.
    if (size[0] < 681 || spot.height < 2000)
      expect(room.under * larger).toBeGreaterThan(board.rail)
  })

  it.each(cases)('goes past the board on %j with %j', (size, spot) => {
    const { at, board, height, width } = setUp(size, spot)
    const { whole, page, left, top, plane } = board
    const [begins, up] = at(whole, [left, top], plane)
    const corner = [left + spot.width, top - spot.height] as [number, number]
    const [ends, down] = at(whole, corner, plane)
    // All of it, or as much as there is room for, with where the reader goes.
    if ((spot.width + 40) / whole.far < width) {
      expect(begins).toBeGreaterThan(-width / 2)
      expect(ends).toBeLessThan(width / 2)
    } else {
      const [goes] = at(whole, [page.x, 0], plane)
      expect(Math.abs(goes)).toBeLessThan(width / 2)
    }
    // Over the tab, if it isn't so long that nothing could be made out any more.
    if ((spot.height + 40) / whole.far > height - TAB) return
    expect(up).toBeLessThan(height / 2)
    expect(down).toBeGreaterThan(TAB - height / 2)
  })

  // The writing lies over the picture with the bookcase in it.
  it.each(cases)('has the board in full view, on %j with %j', (size, spot) => {
    const { at, board, bookcase, from, room, width } = setUp(size, spot)
    for (const way of ways(room))
      for (let turned = 0; turned <= 1; turned += 0.01) {
        const view = walk(board, from(way), turned)
        // With the frame around it.
        const [begins] = at(view, [board.left - 6, 0], board.plane)
        const { right } = bookcase(view)
        const isApart = begins > width / 2 || right < -width / 2
        if (!isApart) expect(right).toBeLessThan(begins)
      }
  })

  const sized = cases.flatMap(([size, spot]) =>
    zooms.map((zoom) => [size, zoom, spot] as const),
  )
  it.each(sized)('is unhurried, on %j at %d with %j', (size, zoom, spot) => {
    const { board, from, height, room, width } = setUp(size, spot, zoom)
    const spots = [-0.5, 0, 0.5].flatMap((x) =>
      [-0.5, 0, 0.5].map((y) => [x * width, y * height]),
    )
    for (const way of ways(room))
      for (const [begin, end] of [
        [0, 1],
        [1, 0],
      ]) {
        const seen = pictures(begin, end, !!board.straight).map((n) =>
          walk(board, from(way), n),
        )
        /** How far what is on the screen goes until the next picture. */
        const steps = seen.slice(1).map((now, i) => {
          const last = seen[i]
          const goes = spots.map(([x, y]) =>
            Math.hypot(
              (last.x + x * last.far - now.x) / now.far - x,
              (last.y + y * last.far - now.y) / now.far - y,
            ),
          )
          return Math.max(...goes)
        })
        expect(Math.max(...steps)).toBeLessThan(0.09 * Math.max(...size))
        // But something happens as soon as there is a tap.
        expect(steps[0] + steps[1] + steps[2]).toBeGreaterThan(3)
      }
  })
})

describe('a view', () => {
  it('is the same as how everything is moved for it', () => {
    const { board, eye } = setUp([390, 844])
    const { plane, whole }: Standing = board
    isSame(viewAt(movedFor(whole, plane, eye), plane, eye), whole)
  })
})
