import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { BoardPage } from './boardPage'
import { buildBookcase, scaleOf } from './bookcase'
import type { Point } from './geometry'
import { standOf, type LastBoard } from './lastBoard'
import type { Renderer } from './renderer'
import type { Plan } from './room/plan'
import { HIGHER } from './size'
import { viewFrom } from './view'
import { Wall } from './wall'

const PHONE: [number, number] = [393, 852]
const MAC: [number, number] = [1470, 830]
const last: LastBoard = {
  ...{ size: [1633, 697], screen: PHONE, above: 132 },
  pens: { blue: 500, green: 816 },
}

/** The walls on a screen of that size, without the page of the board, and a page for it on
 * which that is so high. */
function setUp([width, height] = PHONE, high = last.size[1]) {
  const eye = 2.3 * Math.max(height, width * 0.62)
  /** Everything that the room was made for. */
  const plans: Plan[] = []
  const renderer = {
    ...{ width, height, eye, lacksBoard: false },
    solid: () => {},
    arrange: (plan: Plan) => plans.push(plan),
  }
  const room = buildBookcase(renderer as unknown as Renderer)
  const wall = new Wall(renderer as unknown as Renderer)
  const [wide] = last.size
  const page = {
    stage: { dataset: {} },
    writing: { style: { transform: '' } },
    stand: () => ({
      ...{ zoom: 1, scale: 1, middle: 400, above: 132, pens: last.pens },
      spot: { left: -600, top: 60, width: wide, height: high },
    }),
    halt: () => {},
    read: () => ({}),
  } as unknown as BoardPage
  const gazed: Point = viewFrom(room, [0, 0])
  /** Draws it for somebody in front of the books, who may have some of the room in sight. */
  const paint = (isAround: boolean) => {
    const moved = wall.view(gazed)
    wall.follow(moved, isAround)
    return isAround ? wall.around(moved) : undefined
  }
  const higher = ({ bookcase, board } = wall.plan!) =>
    (bookcase.top - bookcase.foot) / (board.top - board.foot)
  return { higher, page, paint, plans, renderer, room, wall }
}

// The plan of the room asks whether it is dark.
const appearance = { appearance: 'light' }
beforeAll(() => {
  vi.stubGlobal('document', { documentElement: { dataset: appearance } })
})
afterAll(() => void vi.unstubAllGlobals())

describe('the board that somebody left', () => {
  it('is as large as it was, to the last digit, on the same screen', () => {
    const { k } = scaleOf(...PHONE)
    const { spot, above, pens } = standOf(k, last)
    expect([spot.width, spot.height]).toEqual(last.size)
    expect({ above, pens }).toEqual({ above: last.above, pens: last.pens })
  })
  it('is as large beside the furniture on any other', () => {
    const [here, there] = [MAC, PHONE].map((screen) => scaleOf(...screen).k)
    const { spot, pens } = standOf(here, last)
    expect(spot.width / here).toBeCloseTo(last.size[0] / there)
    expect(spot.height / here).toBeCloseTo(last.size[1] / there)
    expect(pens.blue! / spot.width).toBeCloseTo(500 / 1633)
  })
  it('has the shape of a real one before anybody was there', () => {
    const { spot, pens } = standOf(1)
    expect(spot.width / spot.height).toBeGreaterThan(1.4)
    expect(spot.width / spot.height).toBeLessThan(2.6)
    for (const at of Object.values(pens)) expect(at).toBeLessThan(spot.width)
  })
})

describe.each([PHONE, MAC])('the room on %i by %i', (...screen) => {
  it('is there without the page of the board, and only made to be seen', () => {
    const { higher, paint, plans, room, wall } = setUp(screen)
    wall.furnish(room)
    expect(wall.isHung).toBe(false)
    expect(higher()).toBeCloseTo(HIGHER)
    paint(false)
    expect(plans).toEqual([])
    const { shift, until } = paint(true)!
    expect([...shift, until].every(Number.isFinite)).toBe(true)
    paint(true)
    expect(plans).toEqual([wall.plan])
  })

  it('is the same once the page is closed', () => {
    const { page, paint, plans, room, wall } = setUp(screen)
    wall.furnish(room)
    wall.rest(1)
    wall.hang(page)
    const { plan } = wall
    wall.remember({ ...last, screen })
    wall.clear()
    expect(wall.place).toBe('books')
    expect(wall.plan).toEqual(plan)
    // So nothing has to be made for somebody who sees it from the shelves then.
    paint(true)
    expect(plans).toEqual([plan])
  })

  it('stands still when the page comes, for whoever has it in sight', () => {
    const set = setUp(screen, last.size[1] + 88)
    const { higher, page, paint, room, wall } = set
    wall.furnish(room)
    wall.remember({ ...last, screen })
    const before = wall.plan!
    paint(true)
    wall.rest(0)
    wall.hang(page)
    const { bookcase, corner, floor, rail } = wall.plan!
    expect({ bookcase, corner, floor, rail }).toEqual({
      ...{ bookcase: before.bookcase, corner: before.corner },
      ...{ floor: before.floor, rail: before.rail },
    })
    // From between the shelves nobody can tell how large the bookcase is.
    wall.clear()
    paint(false)
    wall.hang(page)
    expect(higher()).toBeCloseTo(HIGHER)
  })
})

it('gets dark in the room while nobody is at the board', () => {
  const { paint, plans, room, wall } = setUp()
  wall.furnish(room)
  paint(true)
  appearance.appearance = 'dark'
  wall.arrange()
  appearance.appearance = 'light'
  paint(true)
  expect(plans.map(({ isDark }) => isDark)).toEqual([false, true])
})

it('has no room around the books where that can not be drawn', () => {
  const { paint, renderer, room, wall } = setUp()
  renderer.lacksBoard = true
  wall.furnish(room)
  expect(paint(true)).toBeUndefined()
})
