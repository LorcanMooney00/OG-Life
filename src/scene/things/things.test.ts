import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { aroundOf } from '../around'
import { place } from '../geometry'
import type { Picture, Renderer } from '../renderer'
import { Things } from './things'

vi.mock('./christmas/globe/colours', async (real) => ({
  ...(await real<object>()),
  globeArt: () => null,
}))
vi.mock('./christmas/globe/plaque', async (real) => ({
  ...(await real<object>()),
  plaqueArt: () => null,
}))

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 20) }))
afterEach(() => void vi.useRealTimers())

it('makes the snow globe in two pictures, and shows it only once it is whole', () => {
  const [width, height] = [390, 844]
  const eye = 2.3 * height
  const made: string[] = []
  const renderer = {
    ...{ width, height, eye, picture: () => ({}) },
    solid: (name: string) => void made.push(name),
    saved: (name: string) => name,
  }
  const k = width / 372
  const around = aroundOf([width, height, eye], { k, deck: 0 })
  const art = {} as Picture
  const things = new Things(renderer as unknown as Renderer, art)
  const room = {
    ...{ k, top: 340 * k, end: 2 * width, crown: 700 * k },
    ...around,
  }
  things.arrange(room)
  // Where the globe is in sight.
  const model = place([-room.across, room.rows[1].look, -room.back])
  const seen = () => {
    const names = things.items(model, art).map(({ solid }) => String(solid))
    return ['globe', 'winter'].map((name) => names.includes(name + 0))
  }
  const isMade = (name: string) => made.includes(name + 0)
  expect(seen()).toEqual([false, false])
  expect(isMade('globe') !== isMade('winter')).toBe(true)
  expect(things.ball).toBe(null)
  expect(seen()).toEqual([true, true])
  expect(things.ball).not.toBe(null)
})
