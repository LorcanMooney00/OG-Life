import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { buildBookcase } from './bookcase'
import { mix } from './easing'
import { QUARTER, STRAIGHT_AHEAD } from './eyes'
import { apart, FRAME, hangBoard, SCREENS, type On } from './forTests'
import type { Point } from './geometry'
import { SEES } from './renderer'
import { HIGHER } from './size'

// The plan of the room asks whether it is dark.
const appearance = { appearance: 'light' }
beforeAll(() => {
  vi.stubGlobal('document', { documentElement: { dataset: appearance } })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

/** As usual, as small as it gets, small beside the bookcase, and up close to one end. */
const places = [
  ['phone', 1, [0, 0]],
  ['phone', 0.15, [60, -200]],
  ['laptop', 0.3, [200, 100]],
  ['laptop', 2, [900, 0]],
] as const

describe('the wall with the board on it', () => {
  it('leaves the writing alone while the reader stands in front of it', () => {
    const { look, page, wall, writing } = hangBoard('phone')
    wall.rest(1)
    wall.hang(page)
    expect(look()).toMatchObject({ drawn: 'board', isSeen: false })
    expect(writing.style.transform).toBe('')
  })

  describe.each(places)('on a %s, %d as large and at %j', (...place) => {
    it.each([1, 0.9])('is drawn right under its writing, at %d', (scale) => {
      const { drawn, had, look, page, stand, wall } = hangBoard(...place)
      wall.rest(1)
      wall.hang(page)
      // They still move it, from a little further away, and a keyboard is up.
      Object.assign(stand, { scale, middle: stand.middle - 90 })
      wall.refresh()
      look()
      const board = drawn()
      expect(apart(board, had())).toBeLessThan(0.01)
      // The reader turns to the books. Now the scene has the writing, and nothing jumps.
      wall.go(0)
      const first = look()
      expect(first.drawn).toBe('between')
      expect(apart(first.written, board)).toBeLessThan(0.01)
      let most = 0
      while (wall.step(FRAME)) {
        const { drawn: place, isAhead, written } = look()
        if (place === 'between' && isAhead)
          most = Math.max(most, apart(written, drawn()))
      }
      expect(most).toBeLessThan(0.01)
      expect(look()).toMatchObject({ drawn: 'books', isSeen: true })
    })

    it('is put aside while nobody sees any of it', () => {
      const { drawn, look, next, page, renderer, stand, wall, writing } =
        hangBoard(...place)
      wall.rest(0)
      wall.hang(page)
      wall.go(1)
      const { spot, zoom } = stand
      let isSeen = false
      do {
        if (look().drawn !== 'between') continue
        isSeen ||= drawn()[0][0] < renderer.width
        const [, moved] =
          /^translateY\((.*)px\)$/.exec(writing.style.transform) ?? []
        if (!moved) continue
        // All of it is over the screen until then, and it stays once it is in sight.
        expect(isSeen).toBe(false)
        const foot = spot.top + zoom * (spot.height + Number(moved))
        expect(foot).toBeLessThan(0)
      } while (next())
      expect(isSeen).toBe(true)
    })

    it('comes to rest where the page has it', () => {
      const { drawn, had, look, next, page, wall } = hangBoard(...place)
      wall.rest(0)
      wall.hang(page)
      wall.go(1)
      look()
      expect(wall.isComing).toBe(true)
      let [before, last] = [look().written, look().written]
      while (next()) [before, last] = [last, look().written]
      expect(wall.isComing).toBe(false)
      // The last picture before that is so close to it that nothing blinks.
      expect(apart(last, had())).toBeLessThan(3.5 * Math.max(1, place[1]))
      expect(apart(last, had())).toBeLessThan(apart(before, last))
      expect(look().drawn).toBe('board')
      expect(apart(look().written, had())).toBeLessThan(1e-6)
      expect(apart(drawn(), had())).toBeLessThan(0.01)
    })

    it('has nobody go through a wall, the floor or the ceiling', () => {
      const { gazed, next, page, plans, renderer, wall } = hangBoard(...place)
      wall.rest(1)
      wall.hang(page)
      const isInside = () => {
        const { corner, floor, ceiling, wall: rear } = plans.at(-1)!
        const { shift, until } = wall.around(wall.view(gazed))!
        const [x, y, z] = shift.map((n) => -n)
        expect(x).toBeLessThan(corner - 300)
        expect(z + renderer.eye).toBeGreaterThan(rear + 300)
        expect(y).toBeGreaterThan(floor + 200)
        expect(y).toBeLessThan(ceiling - 200)
        expect(until).toBeGreaterThanOrEqual(SEES.room)
      }
      isInside()
      wall.go(0)
      while (next()) isInside()
    })
  })

  it('is seen straight on at its usual size', () => {
    const { gazed, page, renderer, wall } = hangBoard('phone')
    wall.rest(1)
    wall.hang(page)
    wall.view(gazed)
    expect(renderer).toMatchObject({ ...STRAIGHT_AHEAD, turned: QUARTER })
  })

  it('stays as far back as the reader while only the scene goes on', () => {
    const { had, look, page, stand, wall } = hangBoard('phone')
    wall.rest(1)
    wall.hang(page)
    stand.scale = 0.95
    wall.refresh()
    wall.step(FRAME)
    wall.go(0)
    expect(apart(look().written, had())).toBeLessThan(0.01)
  })

  it('puts the board in its place once, and again when it changes', () => {
    const { page, plans, stand, wall } = hangBoard('phone')
    wall.rest(1)
    wall.hang(page)
    expect(plans).toHaveLength(1)
    const { board, pens } = plans[0]
    expect(pens.blue).toBeCloseTo(board.left + 300)
    expect(wall.refresh()).toBe(false)
    // The reader moves it, which changes nothing about the room.
    stand.spot.left -= 40
    expect(wall.refresh()).toBe(true)
    expect(plans).toHaveLength(1)
    stand.pens.green = 900
    wall.refresh()
    expect(plans).toHaveLength(2)
  })

  it('leaves nothing behind when the page is closed', () => {
    const { gazed, look, page, stage, wall, writing } = hangBoard('phone')
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    wall.step(FRAME)
    look()
    wall.clear()
    expect(stage.dataset).toEqual({})
    expect(writing.style.transform).toBe('')
    expect(wall).toMatchObject({ isHung: false, place: 'books', at: 0 })
    expect(wall.view(gazed)).toBe(gazed)
  })
})

it('goes along with a hand that has the board on the way, without a jerk', () => {
  const { had, look, next, page, stand, wall } = hangBoard('phone')
  wall.rest(0)
  wall.hang(page)
  wall.go(1)
  while (wall.at < 0.7) next()
  const [hand, steps] = [8, [] as number[]]
  for (let [last, goesOn] = [look().written, true]; goesOn;) {
    stand.spot.left -= hand
    goesOn = next()
    const { written } = look()
    steps.push(apart(last, written))
    last = written
  }
  const more = steps.slice(1).map((n, i) => n - steps[i])
  expect(Math.max(...more)).toBeLessThan(2)
  // By the end only the hand moves it.
  expect(steps.at(-1)).toBeLessThan(hand + 3.5)
  expect(apart(look().written, had())).toBeLessThan(1e-6)
})

describe('something that comes on the board on the way there', () => {
  /** Two readers who are as far on the way. Something comes for the second one now. */
  function twice(on: On, zoom: number, when: number, to = 1) {
    const [as, now] = [hangBoard(on, zoom), hangBoard(on, zoom)]
    for (const { look, next, page, wall } of [as, now]) {
      wall.rest(1 - to)
      wall.hang(page)
      wall.go(to)
      look()
      while (Math.abs(wall.at - to) > 1 - when) next()
    }
    return [as, now]
  }
  const cases = [
    ['phone', 1, 0.3, 1],
    ['phone', 1, 0.6, 1],
    ['phone', 1, 0.85, 1],
    ['laptop', 0.3, 0.6, 1],
    ['laptop', 1, 0.3, 0],
  ] as const

  it.each(cases)(
    'leaves it where it was, on a %s at %d, %d to %d',
    (...now) => {
      const [as, set] = twice(...now)
      const [, zoom, , to] = now
      const { height } = set.stand.spot
      // Some of it comes over what the reader will look at, which the page keeps where it
      // is, and some below that.
      const [over, all] = [100, 240]
      set.stand.spot.height += all
      set.stand.spot.top -= over * zoom
      const { isSeen } = as.look()
      const count = set.plans.length
      for (const { wall } of [as, set]) wall.step(FRAME)
      // With the bookcase in sight the board stays on its ledge and grows up from there.
      // Later on it is the writing that stays.
      const lower = isSeen ? all : over
      const { isAhead, written } = as.look()
      expect(isAhead).toBe(true)
      expect(apart(set.look(lower, height).written, written)).toBeLessThan(3)
      expect(set.plans.length).toBe(count + 1)
      // And it is there in the end.
      while (set.next());
      if (to) expect(apart(set.look().written, set.had())).toBeLessThan(1e-6)
    },
  )

  it('leaves the books where they are while they fill the screen', () => {
    for (const on of ['phone', 'laptop'] as const) {
      const [as, set] = twice(on, 1, 0.02)
      const book: Point[] = [-60, 60].flatMap((x) =>
        [0, 300].map((y): Point => [x, y, 0]),
      )
      /** They are in the measure of the shelves, which gets larger with the board. */
      const seen = ({ onScreen, plans }: typeof set) => {
        const { size } = plans.at(-1)!
        return onScreen(book.map((at) => at.map((n) => n * size) as Point))
      }
      set.stand.spot.height += 500
      for (const { wall } of [as, set]) wall.step(FRAME)
      for (const { look } of [as, set]) look()
      expect(set.plans.at(-1)!.size).not.toBeCloseTo(as.plans.at(-1)!.size)
      expect(apart(seen(as), seen(set))).toBeLessThan(2)
    }
  })

  it('is where the writing is for whoever is there at once', () => {
    const [, { drawn, had, next, stand, wall }] = twice('phone', 1, 0.8)
    stand.spot.height += 300
    next()
    wall.rest(1)
    wall.arrange()
    expect(apart(drawn(), had())).toBeLessThan(0.01)
  })

  it('may be another screen, as when a phone is turned', () => {
    const [{ gazed, had, look, next, renderer, stand, wall }] = twice(
      ...(['phone', 1, 0.5] as const),
    )
    const { width, height } = renderer
    Object.assign(renderer, { width: height, height: width })
    stand.middle = width / 2
    wall.furnish(buildBookcase(renderer))
    while (next()) expect(wall.view(gazed).every(Number.isFinite)).toBe(true)
    expect(apart(look().written, had())).toBeLessThan(1e-6)
  })

  it('has a bookcase that keeps its height beside it', () => {
    const { look, next, page, plans, stand, wall } = hangBoard('phone')
    const grow = () => {
      stand.spot.height += 200
      next()
    }
    const higher = () => {
      const { bookcase, board } = plans.at(-1)!
      return (bookcase.top - bookcase.foot) / (board.top - board.foot)
    }
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    look()
    // From between the shelves nobody can tell how large all of it is.
    grow()
    grow()
    expect(higher()).toBeCloseTo(HIGHER)
    while (wall.at < 0.5) next()
    // It must not jump, now that the reader has both in sight.
    const { bookcase } = plans.at(-1)!
    grow()
    expect(plans.at(-1)!.bookcase).toEqual(bookcase)
    // That is made up for in front of the board, before they go back.
    while (next());
    expect(higher()).toBeCloseTo(HIGHER)
  })
})

describe('a press beside a small board', () => {
  // The last one is so high that the bookcase can't be as many times as high as ever.
  const boards = [
    ['phone', 400],
    ['phone', 1150],
    ['phone', 3000],
    ['laptop', 400],
    ['laptop', 1150],
  ] as const
  it.each(boards)(
    'is on the bookcase that is drawn, %s, %i',
    (name, height) => {
      const set = hangBoard(name, 0.3)
      const { gazed, look, onScreen, page, plans, room, stand, wall } = set
      Object.assign(stand.spot, { left: 0.6 * SCREENS[name].size[0], height })
      wall.rest(1)
      wall.hang(page)
      look()
      const { bookcase, size, wall: rear } = plans.at(-1)!
      const { top, foot, front } = bookcase
      // Its top sticks out a little further to both sides than all of it.
      const wide = room.wide * size
      const [[x, y], ...corners] = onScreen([
        [0, (top + foot) / 2, front],
        ...[-wide, wide].flatMap((x) =>
          [top, foot].flatMap((y) =>
            [rear, front].map((z): Point => [x, y, z]),
          ),
        ),
      ])
      const isOn = (left: number, top: number) =>
        wall.isOnBookcase(wall.view(gazed), [left, top])
      expect(isOn(x, y)).toBe(true)
      for (const [left, top] of corners)
        expect(isOn(mix(x, left, 0.98), mix(y, top, 0.98))).toBe(true)
      const [across, down] = [0, 1].map((i) => corners.map((at) => at[i]))
      for (const aside of [Math.min(...across) - 2, Math.max(...across) + 2])
        expect(isOn(aside, y)).toBe(false)
      for (const aside of [Math.min(...down) - 2, Math.max(...down) + 2])
        expect(isOn(x, aside)).toBe(false)
    },
  )

  it('has none in front of the books, or without a board', () => {
    const { gazed, page, wall } = hangBoard('phone')
    const isOn = () => wall.isOnBookcase(wall.view(gazed), [195, 400])
    expect(isOn()).toBe(false)
    wall.rest(0)
    wall.hang(page)
    expect(isOn()).toBe(false)
  })
})
