import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { buildBookcase } from './bookcase'
import type { Point } from './geometry'
import { SEES, type Renderer } from './renderer'
import type { Plan } from './room/plan'
import { HIGHER } from './size'
import { viewFrom } from './view'
import { Wall, type BoardPage, type Stand } from './wall'

const FRAME = 1000 / 60
const [WIDTH, HEIGHT] = [390, 844]

/** The wall with a board on it, whose page is as good as that of a browser here. The reader
 * has the board that many times as large, around the middle of the screen. */
function setUp(zoom = 1) {
  const eye = 2.3 * Math.max(HEIGHT, WIDTH * 0.62)
  const plans: Plan[] = []
  const renderer = {
    ...{ width: WIDTH, height: HEIGHT, eye },
    solid: () => {},
    arrange: (plan: Plan) => plans.push(plan),
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  const stand: Stand = {
    spot: {
      left: WIDTH / 2 + zoom * (-600 - WIDTH / 2),
      top: HEIGHT / 2 + zoom * (77 - HEIGHT / 2),
      ...{ width: 2600, height: 1150 },
    },
    ...{ zoom, scale: 1, middle: HEIGHT / 2, pens: { blue: 300 }, above: 132 },
  }
  const stage = { dataset: {} as DOMStringMap }
  const writing = { style: { transform: '' } }
  const page = {
    ...{ stage, writing },
    stand: () => structuredClone(stand),
    halt: () => {},
    follow: () => () => {},
  } as unknown as BoardPage
  const wall = new Wall(renderer)
  wall.furnish(room)
  const gazed: Point = viewFrom(room, [0, 0])

  /** Where the upper left corner of the writing is in a picture, and how large. The page
   * has it as large as the reader has the board, and in there it is moved. */
  function look() {
    const isSeen = wall.follow(wall.view(gazed))
    const [x, y, size] = writing.style.transform
      ? writing.style.transform.match(/-?[\d.]+(e-\d+)?/g)!.map(Number)
      : [0, 0, 1]
    const { left, top } = stand.spot
    return {
      ...{ x: left + x * zoom, y: top + y * zoom, size: size * zoom },
      ...{ isSeen, drawn: stage.dataset.drawn },
    }
  }
  /** Where that corner of the board is drawn, and how large. */
  function drawn() {
    const { board } = plans.at(-1)!
    const { shift } = wall.around(wall.view(gazed))!
    const [x, y, z] = shift
    const near = eye / (eye - z - board.front)
    return {
      x: WIDTH / 2 + (board.left + x) * near,
      y: HEIGHT / 2 - (board.top + y) * near - renderer.low,
      size: near,
    }
  }
  /** Goes on to the end of the way. The last picture is where the page has the board. */
  function comesToRest() {
    let [before, last] = [look(), look()]
    while (wall.step(FRAME)) [before, last] = [last, look()]
    const { left: x, top: y } = stand.spot
    const end = goes(last, { x, y, size: zoom })
    expect(end).toBeLessThan(3.5)
    expect(end).toBeLessThan(goes(before, last))
  }
  return {
    ...{ comesToRest, drawn, gazed, look, page, plans, stand, stage },
    ...{ renderer, room, wall, writing },
  }
}
type Seen = ReturnType<ReturnType<typeof setUp>['look']>
/** How far anything on the screen goes from one picture to the next. */
function goes(a: Seen, b: Pick<Seen, 'x' | 'y' | 'size'>) {
  const corners = [0, WIDTH].flatMap((x) => [0, HEIGHT].map((y) => [x, y]))
  const far = corners.map(([x, y]) =>
    Math.hypot(
      b.x + ((x - a.x) / a.size) * b.size - x,
      b.y + ((y - a.y) / a.size) * b.size - y,
    ),
  )
  return Math.max(...far)
}

// The plan of the room asks whether it is dark.
const appearance = { appearance: 'light' }
beforeAll(() => {
  vi.stubGlobal('document', { documentElement: { dataset: appearance } })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe('the wall with the board on it', () => {
  it('leaves the writing alone while the reader stands in front of it', () => {
    const { look, page, wall, writing } = setUp()
    wall.rest(1)
    wall.hang(page)
    expect(look()).toMatchObject({ drawn: 'board', isSeen: false })
    expect(writing.style.transform).toBe('')
  })

  it('goes to the shelf from what the reader saw, and stops there', () => {
    const { look, page, stand, wall } = setUp()
    wall.rest(1)
    wall.hang(page)
    // They were still moving the board, a little further away.
    stand.scale = 0.95
    wall.refresh()
    wall.go(0)
    const first = look()
    expect(first).toMatchObject({ drawn: 'between' })
    // All of it is smaller, towards the middle of the screen.
    const { left, top } = stand.spot
    expect(first.size).toBeCloseTo(0.95)
    expect(first.x).toBeCloseTo((left - WIDTH / 2) * 0.95 + WIDTH / 2)
    expect(first.y).toBeCloseTo((top - HEIGHT / 2) * 0.95 + HEIGHT / 2)
    while (wall.step(FRAME)) look()
    expect(look()).toMatchObject({ drawn: 'books', isSeen: true })
  })

  it('steps back towards the middle of a page that a keyboard has made lower', () => {
    const { look, page, stand, wall } = setUp()
    wall.rest(1)
    wall.hang(page)
    stand.scale = 0.95
    stand.middle = HEIGHT / 2 - 150
    wall.refresh()
    wall.go(0)
    const { size, y } = look()
    expect(size).toBeCloseTo(0.95)
    const { middle, spot } = stand
    expect(y).toBeCloseTo((spot.top - middle) * 0.95 + middle)
  })

  describe.each([0.2, 0.45, 0.6, 1, 2])('at %d times its size', (zoom) => {
    /** The same spot and size, as far as anybody can tell. */
    const isUnder = (board: Omit<Seen, 'isSeen' | 'drawn'>, writing: Seen) => {
      expect(board.x).toBeCloseTo(writing.x, 6)
      expect(board.y).toBeCloseTo(writing.y, 6)
      expect(board.size).toBeCloseTo(writing.size, 9)
    }

    it.each([1, 0.9])('is drawn under its writing, %d as large', (scale) => {
      const { drawn, look, page, stand, wall } = setUp(zoom)
      wall.rest(1)
      wall.hang(page)
      Object.assign(stand, { scale, middle: HEIGHT / 2 - 90 })
      wall.refresh()
      look()
      const { x, y, size } = drawn()
      const { middle, spot } = stand
      expect(size).toBeCloseTo(zoom * scale, 9)
      expect(x).toBeCloseTo(WIDTH / 2 + (spot.left - WIDTH / 2) * scale, 6)
      expect(y).toBeCloseTo(middle + (spot.top - middle) * scale, 6)
      // The reader turns to the books. Now the scene has the writing, and nothing jumps.
      wall.go(0)
      const first = look()
      expect(first.drawn).toBe('between')
      isUnder({ x, y, size }, first)
      while (wall.step(FRAME)) {
        const now = look()
        if (wall.place === 'between') isUnder(drawn(), now)
      }
      expect(look().drawn).toBe('books')
    })

    it('comes to rest where the page has it', () => {
      const { comesToRest, drawn, look, page, wall } = setUp(zoom)
      wall.rest(0)
      wall.hang(page)
      wall.go(1)
      look()
      expect(wall.isComing).toBe(true)
      comesToRest()
      expect(wall.isComing).toBe(false)
      const last = look()
      expect(last).toMatchObject({ drawn: 'board', size: zoom })
      isUnder(drawn(), last)
    })
  })

  it('leaves the head of the reader over the floor, however far down they look', () => {
    const set = setUp(0.25)
    const { comesToRest, drawn, gazed, look, page } = set
    const { plans, renderer, stand, wall } = set
    wall.rest(1)
    wall.hang(page)
    // Only the foot of the board is left at the upper edge of the screen.
    stand.spot.top = 0.25 * HEIGHT - 0.25 * stand.spot.height
    wall.refresh()
    look()
    const { floor, wall: behind } = plans.at(-1)!
    const [, y, z] = wall.around(wall.view(gazed))!.shift
    const { eye, low } = renderer
    /** How high up on the screen something is, from the middle. */
    const at = (high: number, back: number) =>
      ((high + y) * eye) / (eye - z - back) + low
    // Their eyes are at the height that stays on the horizon.
    expect(-y).toBeGreaterThan(floor)
    expect(at(-y, behind)).toBeCloseTo(at(-y, behind + 2000))
    expect(low).toBeGreaterThan(0)
    // So the floor comes towards them, down to the lower edge.
    expect(at(floor, behind)).toBeGreaterThan(-HEIGHT / 2)
    expect(at(floor, behind + 2000)).toBeLessThan(at(floor, behind))

    // The way to the books begins there, and ends there again.
    const { x, y: top, size } = drawn()
    expect(top).toBeCloseTo(stand.spot.top)
    wall.go(0)
    expect(goes(look(), { x, y: top, size })).toBeLessThan(1e-6)
    while (wall.step(FRAME)) look()
    expect(renderer.low).toBe(0)
    wall.go(1)
    comesToRest()
  })

  it('is seen as ever at its usual size', () => {
    const { gazed, look, page, renderer, stand, wall } = setUp()
    const isAsEver = () => {
      const around = wall.around(wall.view(gazed))
      expect(renderer.low).toBe(0)
      if (around) expect(around.until).toBe(SEES.room)
    }
    // As far up as the board goes then, with its ledge over the tab.
    stand.spot.top = 0.7 * HEIGHT - stand.spot.height
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    do {
      look()
      isAsEver()
    } while (wall.step(FRAME))
    isAsEver()
  })

  it('stays as far back as the reader while only the scene goes on', () => {
    const { look, page, stand, wall } = setUp()
    wall.rest(1)
    wall.hang(page)
    stand.scale = 0.95
    wall.refresh()
    wall.step(FRAME)
    wall.go(0)
    expect(look().size).toBeCloseTo(0.95)
  })

  it('comes to rest where the page has the board', () => {
    const { comesToRest, look, page, wall } = setUp()
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    look()
    expect(wall.isComing).toBe(true)
    comesToRest()
    expect(wall.isComing).toBe(false)
    expect(look()).toMatchObject({ drawn: 'board', size: 1 })
  })

  it.each(
    [1, 0.3].flatMap((zoom) => [0.3, 0.6, 0.85].map((when) => [zoom, when])),
  )('does not jump at %d if a list grows at %d', (zoom, when) => {
    const { comesToRest, look, page, plans, stand, wall } = setUp(zoom)
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    let [before, last] = [look(), look()]
    while (wall.at < when) {
      wall.step(FRAME)
      ;[before, last] = [last, look()]
    }
    const count = plans.length
    // Some of it comes over what the reader will look at, which the page keeps where it
    // is, and some below that.
    const [over, all] = [100, 240]
    stand.spot.height += all
    stand.spot.top -= over * zoom
    wall.step(FRAME)
    const now = look()
    expect(plans.length).toBe(count + 1)
    // With the bookcase in sight the board stays on its ledge and grows up from there.
    // Later on it is the writing that stays.
    const grew = last.isSeen ? all : over
    const same = { ...now, y: now.y + grew * now.size }
    expect(goes(last, same)).toBeLessThan(goes(before, last) * 1.5 + 6)
    comesToRest()
  })

  it('goes on to the board if the screen is turned on the way', () => {
    const { gazed, look, page, renderer, wall } = setUp()
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    const step = () => {
      const isMoving = wall.step(FRAME)
      look()
      return isMoving
    }
    while (wall.at < 0.5) step()
    Object.assign(renderer, { width: HEIGHT, height: WIDTH })
    wall.furnish(buildBookcase(renderer))
    while (step()) expect(wall.view(gazed).every(Number.isFinite)).toBe(true)
  })
  it('is where the writing is for whoever ends the way while a list grows', () => {
    const { drawn, look, page, stand, wall } = setUp()
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    while (wall.at < 0.8) {
      wall.step(FRAME)
      look()
    }
    stand.spot.height += 300
    wall.step(FRAME)
    look()
    wall.rest(1)
    wall.arrange()
    const { x, y } = drawn()
    expect([x, y]).toEqual([
      expect.closeTo(stand.spot.left, 3),
      expect.closeTo(stand.spot.top, 3),
    ])
  })
  it('does not jump if the lists come while the bookcase fills the screen', () => {
    const { gazed, look, page, stand, wall } = setUp()
    const eye = 2.3 * HEIGHT
    /** Where the corners of a book are on the screen. */
    const seen = () => {
      const [x, y, z] = wall.view(gazed)
      const near = eye / (eye - z)
      return [-60, 60].flatMap((across) =>
        [0, 300].map((up) => [(across + x) * near, (up + y) * near]),
      )
    }
    const step = () => {
      const before = seen()
      wall.step(FRAME)
      look()
      const far = seen().map(([x, y], i) =>
        Math.hypot(x - before[i][0], y - before[i][1]),
      )
      return Math.max(...far)
    }
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    let last = 0
    while (wall.at < 0.08) last = step()
    stand.spot.height += 500
    expect(step()).toBeLessThan(last + 8)
  })

  it('has a bookcase that keeps its height beside a board that grows', () => {
    const { look, page, plans, stand, wall } = setUp()
    const grow = () => {
      stand.spot.height += 200
      wall.step(FRAME)
      look()
    }
    const higher = () => {
      const { bookcase, board } = plans.at(-1)!
      return (bookcase.top - bookcase.foot) / (board.top - board.foot)
    }
    wall.rest(0)
    wall.hang(page)
    wall.go(1)
    // From between the shelves nobody can tell how large all of it is.
    grow()
    grow()
    expect(higher()).toBeCloseTo(HIGHER)
    while (wall.at < 0.5) {
      wall.step(FRAME)
      look()
    }
    // It must not jump, now that the reader has both in sight.
    const { bookcase } = plans.at(-1)!
    grow()
    expect(plans.at(-1)!.bookcase).toEqual(bookcase)
    // That is made up for in front of the board, before they go back.
    while (wall.step(FRAME)) look()
    expect(higher()).toBeCloseTo(HIGHER)
  })

  describe('if the board grows', () => {
    /** What a reader sees who has just got there. A small one has the bookcase beside it.
     * It has got that much higher on the way. */
    function arrived(zoom = 0.3, more = 240) {
      const set = setUp(zoom)
      const { drawn, look, page, plans, stand, wall } = set
      if (zoom < 1) stand.spot.left = 160
      wall.rest(0)
      wall.hang(page)
      wall.go(1)
      while (wall.at < 0.6) {
        wall.step(FRAME)
        look()
      }
      stand.spot.height += more
      let isMoving = true
      while (wall.place === 'between') {
        isMoving = wall.step(FRAME)
        look()
      }
      /** How far on the screen the bookcase reaches over the upper edge of the board, and
       * down from that, and how many times as high as the board it is. */
      const reach = () => {
        const { bookcase, board } = plans.at(-1)!
        const up = bookcase.top - board.top
        const down = board.top - bookcase.foot
        const higher = (up + down) / (board.top - board.foot)
        return { up: zoom * up, down: zoom * down, higher }
      }
      /** Where that ends beside a board that is as high as this one is by now. */
      const due = () => {
        const high = zoom * stand.spot.height
        return { up: (HIGHER - 1) * high, down: high, higher: HIGHER }
      }
      const isDue = () => {
        const [is, goal] = [reach(), due()]
        expect(is.up).toBeCloseTo(goal.up)
        expect(is.down).toBeCloseTo(goal.down)
        expect(is.higher).toBeCloseTo(goal.higher)
      }
      /** Draws one more picture. Says whether anything still moves. */
      const next = () => {
        const goesOn = wall.step(FRAME)
        look()
        const { left: x, top: y } = stand.spot
        const now = drawn()
        expect(now.x).toBeCloseTo(x, 6)
        expect(now.y).toBeCloseTo(y, 6)
        expect(now.size).toBeCloseTo(zoom, 9)
        return goesOn
      }
      /** Goes on until nothing moves. Says how many pictures that took. No edge of the
       * bookcase goes further than that in one of them, or turns back by a pixel. */
      const follows = (
        most: number,
        meanwhile: (n: number) => void = () => {},
      ) => {
        const [first, all] = [reach(), { up: 0, down: 0 }]
        let [was, n] = [first, 0]
        for (let goesOn = true; goesOn; n++) {
          meanwhile(n)
          goesOn = next()
          const now = reach()
          for (const edge of ['up', 'down'] as const) {
            const goes = Math.abs(now[edge] - was[edge])
            expect(goes).toBeLessThan(most)
            all[edge] += goes
          }
          was = now
        }
        expect(all.up).toBeLessThan(Math.abs(was.up - first.up) + 2)
        expect(all.down).toBeLessThan(Math.abs(was.down - first.down) + 2)
        return n
      }
      return { ...set, follows, isDue, isMoving, next, reach }
    }
    /** The same if it only does so now. */
    function stands(zoom = 0.3, more = 240) {
      const set = arrived(zoom, 0)
      expect(set.isMoving).toBe(false)
      set.stand.spot.height += more
      set.wall.refresh()
      return { ...set, isMoving: set.wall.isGrowing }
    }
    const both = [
      ['on the way there', arrived],
      ['while the reader stands there', stands],
    ] as const

    it.each([
      ...both.map(([when, begin]) => [240, when, begin] as const),
      [-240, 'while the reader stands there', stands] as const,
    ])('has a bookcase that softly follows, %i %s', (more, _, begin) => {
      const { follows, isDue, isMoving } = begin(0.3, more)
      expect(isMoving).toBe(true)
      const took = follows((0.3 * HIGHER * 240) / 10) * FRAME
      isDue()
      expect(took).toBeGreaterThan(400)
      expect(took).toBeLessThan(650)
    })

    it('has that where it was at first, but not the wall under the board', () => {
      const { plans, reach, stand, wall } = arrived(0.3, 0)
      const [was, reached] = [plans.at(-1)!, reach()]
      stand.spot.height += 240
      wall.refresh()
      const [now, reaches] = [plans.at(-1)!, reach()]
      expect(reaches.up).toBeCloseTo(reached.up)
      expect(reaches.down).toBeCloseTo(reached.down)
      const under = ({ board, rail, floor }: Plan) => [
        board.foot - rail,
        rail - floor,
      ]
      expect(under(now)[0]).toBeCloseTo(under(was)[0])
      expect(under(now)[1]).toBeCloseTo(under(was)[1])
    })

    it.each(both)('has it as high at once if unseen, %s', (_, begin) => {
      const { isDue, isMoving, plans } = begin(1)
      expect(isMoving).toBe(false)
      isDue()
      const sizes = plans.map(({ bookcase }) => bookcase.top - bookcase.foot)
      expect(new Set(sizes).size).toBe(2)
    })

    it.each(both)('leaves it so for whoever turns back, %s', (_, begin) => {
      const { isDue, look, next, reach, wall } = begin()
      for (let i = 0; i < 8; i++) next()
      const now = reach()
      expect(now.higher).toBeLessThan(HIGHER - 0.01)
      wall.go(0)
      while (wall.at > 0.5) {
        wall.step(FRAME)
        look()
        expect(reach()).toEqual(now)
      }
      while (wall.step(FRAME)) look()
      isDue()
    })

    it('has it as high at once if the room is built anew meanwhile', () => {
      const { isDue, next, room, wall } = stands()
      for (let i = 0; i < 8; i++) next()
      wall.furnish(room)
      isDue()
      expect(next()).toBe(false)
      isDue()
    })

    it('has it as high at once for a reader who wants nothing to move', () => {
      const { isDue, next, stand, wall } = arrived(0.3, 0)
      stand.spot.height += 240
      wall.refresh(false)
      isDue()
      expect(next()).toBe(false)
    })

    it('has it come down as softly where it does not get any higher', () => {
      const { follows, plans, reach, stand, wall } = arrived(0.3, 0)
      stand.spot.height = 2400
      wall.refresh(false)
      expect(plans.at(-1)!.size).toBe(1)
      const { down } = reach()
      stand.spot.height += 240
      wall.refresh()
      expect(reach().down).toBeCloseTo(down)
      expect(follows((0.3 * 240) / 10)).toBeGreaterThan(20)
      expect(reach().down).toBeCloseTo(0.3 * 2640)
      expect(plans.at(-1)!.size).toBe(1)
    })

    it('has it keep up with more lines, while the reader moves the board', () => {
      const { follows, isDue, reach, stand, wall } = stands(0.3, 60)
      const took = follows((0.3 * HIGHER * 300) / 30, (n) => {
        const { up, down } = reach()
        if (n && n < 50 && !(n % 10)) stand.spot.height += 60
        stand.spot.left += 2
        wall.refresh()
        // It only goes on from one picture to the next.
        expect(reach().up).toBeCloseTo(up)
        expect(reach().down).toBeCloseTo(down)
      })
      isDue()
      expect(took).toBeGreaterThan(50)
    })
  })

  describe('for a press beside a small board', () => {
    // The last one is so high that the bookcase can't be as many times as high as ever.
    it.each([400, 1150, 3000])(
      'is the bookcase what it draws, %i',
      (height) => {
        const set = setUp(0.3)
        const { gazed, look, page, plans, renderer, room, stand, wall } = set
        Object.assign(stand.spot, { left: 160, height })
        wall.rest(1)
        wall.hang(page)
        look()
        const { bookcase, size } = plans.at(-1)!
        const { left, right, top, foot, front } = bookcase
        const [x, y, z] = wall.around(wall.view(gazed))!.shift
        const near = renderer.eye / (renderer.eye - z - front)
        const across = (n: number) => WIDTH / 2 + (n + x) * near
        const down = (n: number) => HEIGHT / 2 - (n + y) * near - renderer.low
        const [middle, half] = [
          across((left + right) / 2),
          down((top + foot) / 2),
        ]
        const isOn = (...spot: [number, number]) =>
          wall.isOnBookcase(wall.view(gazed), spot)
        expect(isOn(across(left) + 2, half)).toBe(true)
        expect(isOn(across(right) - 2, half)).toBe(true)
        expect(isOn(middle, down(top) + 2)).toBe(true)
        expect(isOn(middle, down(foot) - 2)).toBe(true)
        // Its top sticks out a little further to both sides than all of it.
        const wide = room.wide * size
        expect(isOn(across(-wide) - 2, half)).toBe(false)
        expect(isOn(across(wide) + 2, half)).toBe(false)
        expect(isOn(middle, down(top) - 2)).toBe(false)
        expect(isOn(middle, down(foot) + 2)).toBe(false)
      },
    )

    it('has none in front of the books, or without a board', () => {
      const { gazed, page, wall } = setUp()
      const isOn = () => wall.isOnBookcase(wall.view(gazed), [195, 400])
      expect(isOn()).toBe(false)
      wall.rest(0)
      wall.hang(page)
      expect(isOn()).toBe(false)
    })
  })

  it('puts the board in its place once, and again when it changes', () => {
    const { page, plans, stand, wall } = setUp()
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
    const { gazed, look, page, stage, wall, writing } = setUp()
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
