import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildBookcase } from '../bookcase'
import { STRAIGHT_AHEAD, eyeAt } from '../eyes'
import type { Way } from '../gaze'
import { place, STRIDE } from '../geometry'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { viewFrom } from '../view'
import { christmas } from './christmas'
import { drawNothing } from './drawNothing'
import { everyday } from './everyday'
import { Things } from './things'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 20) })
  drawNothing()
})
afterEach(() => void vi.useRealTimers())

const BOOKS: Way = [0, 0]
const GLOBE: Way = [1, 1]

function setUp(width: number, height: number) {
  const made: string[] = []
  const renderer = {
    ...{ ...STRAIGHT_AHEAD, width, height, eye: eyeAt(width, height) },
    picture: () => ({}),
    solid: (name: string) => void made.push(name),
    saved: (name: string) => name,
  } as unknown as Renderer
  const art = {} as Picture
  const things = new Things(renderer, art)
  const room = buildBookcase(renderer)
  things.arrange(room)
  /** Whether the globe is drawn for a reader who looks there, and what is in it. */
  const drawn = (way: Way) => {
    const items = things.items(place(viewFrom(room, way)), art, false)
    const names = items.map(({ solid }) => String(solid))
    return ['globe', 'winter'].map((name) => names.includes(name + 0))
  }
  return { drawn, isMade: (name: string) => made.includes(name + 0), things }
}

it('makes the snow globe in two pictures, and shows it only once it is whole', () => {
  const { drawn, isMade, things } = setUp(390, 844)
  expect(drawn(GLOBE)).toEqual([false, false])
  expect(isMade('globe') !== isMade('winter')).toBe(true)
  expect(things.ball).toBe(null)
  expect(drawn(GLOBE)).toEqual([true, true])
  expect(things.ball).not.toBe(null)
})

it('lets it snow only where one sees that, though the globe is drawn before', () => {
  const { drawn, things } = setUp(1440, 900)
  while (things.prepare());
  expect(drawn(BOOKS)).toEqual([true, true])
  expect(things.ball).toBe(null)
  expect(drawn(GLOBE)).toEqual([true, true])
  expect(things.ball).not.toBe(null)
})

const DAYS = [
  ['at Christmas', new Date(2026, 11, 20), christmas],
  ['on any other day', new Date(2027, 1, 20), everyday],
] as const
const fetchedOf = (all: typeof christmas) =>
  Object.keys(all).filter((name) => all[name].fetch)

it.each(DAYS)(
  'has more at the ends of a wide shelf, once that has been fetched, %s',
  async (_, day, all) => {
    vi.setSystemTime(day)
    const { isMade, things } = setUp(1440, 900)
    const come = vi.spyOn(things, 'come')
    while (things.prepare());
    const names = fetchedOf(all)
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter(isMade)).toEqual([])
    await all[names[0]].fetch!()
    await vi.waitFor(() => expect(come).toHaveBeenCalled())
    while (things.prepare());
    expect(names.filter(isMade)).toEqual(names)
  },
)

it.each(DAYS)(
  'does not fetch what a phone has no room for, %s',
  async (_, day, all) => {
    vi.setSystemTime(day)
    const fetches = fetchedOf(all).map((name) => vi.spyOn(all[name], 'fetch'))
    setUp(390, 844)
    for (const fetch of fetches) expect(fetch).not.toHaveBeenCalled()
    setUp(1440, 900)
    for (const fetch of fetches) expect(fetch).toHaveBeenCalled()
  },
)

it('has nothing that goes further back than to either side', async () => {
  const renderer = {
    ...{ width: 1440, height: 900, eye: eyeAt(1440, 900), solid: () => {} },
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  for (const [name, thing] of [christmas, everyday].flatMap((all) =>
    Object.entries(all),
  )) {
    const make = thing.make ?? (await thing.fetch!())[name]
    for (const { mesh } of make())
      for (const { turn } of thing.places(room)) {
        const [, , z0, , , , z1, , , , z2] = place([0, 0, 0], 1, turn)
        let back = 0
        for (let i = 0; i < mesh.data.length; i += STRIDE) {
          const [x, y, z] = mesh.data.slice(i, i + 3)
          back = Math.min(back, z0 * x + z1 * y + z2 * z)
        }
        expect(-back).toBeLessThan(thing.room[0])
      }
  }
})

it('lifts the jar, and leaves its light and its shade on the shelf', () => {
  const { things } = setUp(1440, 900)
  while (things.prepare());
  const ahead = place([0, 0, 0])
  const highs = () =>
    things
      .items(ahead, {} as Picture, false)
      .filter(({ solid }) => String(solid).startsWith('markers'))
      .map(({ model }) => model[13])
  const before = highs()
  things.lifted = 1
  const moved = highs().map((high, i) => high > before[i])
  expect(moved).toEqual([true, true, false, false, true, true])
})
