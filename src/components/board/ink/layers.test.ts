import { expect, it } from 'vitest'
import { layersOf, lengthOf } from './layers'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../../books/board/strokes.css', import.meta.url),
  'utf8',
)
/** A stroke by its name, just as a browser gives it back. */
const urlOf = (name: string) => css.match(`--${name}: (url\\("[^"]*"\\))`)![1]
const round = (n: number) => Math.round(n * 100) / 100
/** Where each stroke is in a box, and how wide and high. */
const places = (...[look, width, height]: Parameters<typeof layersOf>) =>
  layersOf(look, width, height).map(({ left, top, across, down }) =>
    [left, top, across, down].map(round),
  )

it.each([
  ['12px', 40, 12],
  ['100%', 40, 40],
  ['calc(100% - 25px)', 64, 39],
  ['calc(25px - 100%)', 64, -39],
  ['0%', 40, 0],
])('%s of %d pixels is %d', (length, all, is) => {
  expect(lengthOf(length, all)).toBe(is)
})

it('knows each stroke that there is', () => {
  const names = [...css.matchAll(/--([\w-]+): url\(/g)].map(([, name]) => name)
  expect(names.length).toBeGreaterThan(10)
  for (const name of new Set(names)) {
    const found = layersOf([urlOf(name), '100% 100%', '0px 0px'], 110, 10)
    // That one is no stroke, it only thins the ink.
    expect(found, name).toHaveLength(name === 'dry' ? 0 : 1)
    if (found[0]) expect(found[0].outline[0]).toMatch(/^M[\d.-]+ [\d.-]+Q.*Z$/)
  }
})

it('puts a stroke under a heading, as wide as that', () => {
  const look = [urlOf('under-1'), '100% 100%', '0px 0px'] as const
  expect(places([...look], 220, 9)).toEqual([[0, 0, 2, 0.9]])
})

it('has the three pieces of the bracket beside today, one after the other', () => {
  const images = ['hook', 'pull', 'heel'].map(urlOf).join(', ')
  const places_ = '0px 0px, 0px 25px, 0px 100%'
  const first = '12px 25px, 12px calc(100% - 25px), 12px 0px'
  expect(places([images, first, places_], 12, 64)).toEqual([
    [0, 0, 0.86, 1],
    [0, 25, 0.86, 0.39],
  ])
  const last = '12px 0px, 12px calc(100% - 25px), 12px 25px'
  const from = '0px 0px, 0px 0px, 0px 100%'
  expect(places([images, last, from], 12, 64)).toEqual([
    [0, 0, 0.86, 0.39],
    [0, 39, 0.86, 1],
  ])
})

it('has the dash in the middle of its box', () => {
  const look = [urlOf('dash'), '18px 8px', '50% 50%'] as const
  expect(places([...look], 20, 28)).toEqual([[1, 10, 0.9, 1]])
})

it('strikes out only what is done', () => {
  const strike = urlOf('strike')
  expect(places([strike, '0px 9px', '0px 58%'], 120, 28)).toEqual([])
  expect(places([strike, '100% 9px', '0px 58%'], 120, 28)).toEqual([
    [0, 11.02, 0.5, 1],
  ])
})

it('ends a stroke that is longer than its box with that', () => {
  const [[, , across]] = places(
    [urlOf('inked'), '700px 10px', '0px 0px'],
    70,
    6,
  )
  expect(across).toBe(0.1)
})

it('has nothing where nothing is drawn', () => {
  expect(layersOf(['none', 'auto', '0% 0%'], 40, 40)).toEqual([])
})
