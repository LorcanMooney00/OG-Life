import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildBookcase } from '../bookcase'
import type { Way } from '../gaze'
import { place, STRIDE } from '../geometry'
import { eyeAt, type Picture, type Renderer } from '../renderer'
import { viewFrom } from '../view'
import { christmas } from './christmas'
import { everyday } from './everyday'
import { Things } from './things'

vi.mock('./christmas/globe/colours', async (real) => ({
  ...(await real<object>()),
  globeArt: () => null,
}))
vi.mock('./christmas/globe/plaque', async (real) => ({
  ...(await real<object>()),
  plaqueArt: () => null,
}))
vi.mock('./christmas/nutcracker/painted', async (real) => ({
  ...(await real<object>()),
  faceArt: () => null,
}))
vi.mock('./christmas/reindeer/grain', () => ({ birchArt: () => null }))

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 20) }))
afterEach(() => void vi.useRealTimers())

const BOOKS: Way = [0, 0]
const GLOBE: Way = [1, 1]

function setUp(width: number, height: number) {
  const made: string[] = []
  const renderer = {
    ...{ width, height, eye: eyeAt(width, height), picture: () => ({}) },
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

it('has nothing that goes further back than to either side', () => {
  const renderer = {
    ...{ width: 1440, height: 900, eye: eyeAt(1440, 900), solid: () => {} },
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  for (const thing of [christmas, everyday].flatMap((all) =>
    Object.values(all),
  ))
    for (const { mesh } of thing.make())
      for (const { turn } of thing.places(room)) {
        const [, , z0, , , , z1, , , , z2] = place([0, 0, 0], 1, turn)
        let back = 0
        for (let i = 0; i < mesh.data.length; i += STRIDE) {
          const [x, y, z] = mesh.data.slice(i, i + 3)
          back = Math.min(back, z0 * x + z1 * y + z2 * z)
        }
        expect(-back).toBeLessThan(thing.room[0])
      }
})
