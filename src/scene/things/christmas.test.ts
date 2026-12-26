import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildBookcase } from '../bookcase'
import { place, type Point } from '../geometry'
import type { Picture, Renderer } from '../renderer'
import { viewFrom } from '../view'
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

/** So much further than it goes the shelf gives, for whoever pulls it. */
const GIVES = 1 / 12

// What is drawn changes the shadows of the whole picture, wherever it is.
it.each([
  [390, 844],
  [320, 568],
  [412, 915],
  [740, 360],
  [844, 390],
  [820, 1180],
  [1280, 800],
  [1440, 900],
  [2560, 1300],
])(
  'has the ends of the garlands and the wreath only for whoever steps back, on %i by %i',
  (width, height) => {
    const eye = 2.3 * Math.max(height, width * 0.62)
    const renderer = {
      ...{ width, height, eye, solid: () => {}, picture: () => ({}) },
      saved: (name: string) => name,
    } as unknown as Renderer
    const room = buildBookcase(renderer)
    const things = new Things(renderer, {} as Picture)
    things.arrange(room)
    const seen = (view: Point) =>
      things
        .items(place(view), {} as Picture)
        .map(({ solid }) => String(solid).replace(/\d+$/, ''))
        .filter((name) => /tail|wreath|trimming/.test(name))
    for (const aside of [-1 - GIVES, -1, 0, 1, 1 + GIVES])
      for (const down of [-GIVES, 0, 1, 2, 2 + GIVES])
        expect(seen(viewFrom(room, [aside, down]))).toEqual([])

    const back: Point = [0, -(room.crown + room.under) / 2, -4 * eye]
    // One part of the wreath is made for each picture.
    seen(back)
    expect(new Set(seen(back))).toEqual(new Set(['tail', 'wreath', 'trimming']))
  },
)
