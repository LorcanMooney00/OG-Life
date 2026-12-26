import { describe, expect, it } from 'vitest'
import { tone } from '../../room/paint'
import { labelled, plastic, tonesFor } from './plastic'

const inks = ['blue', 'green', 'red', 'black'] as const
// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../../books/board/pens.css', import.meta.url),
  'utf8',
)
/** The colours of the writing on the board, by day and in the evening. */
const written = css
  .split('}')
  .slice(0, 2)
  .map((rules) =>
    inks.map((ink) => rules.match(`--${ink}: (#[0-9a-f]{6})`)![1]),
  )
/** The tone of each cap, as the shader has it. */
const caps = (isDark: boolean) =>
  inks.map((_, i) => [...tonesFor(isDark).slice(4 * i, 4 * i + 3)])

/** Which colour it is, all the way round from 0 to 360, and how strong. */
function hueOf([r, g, b]: number[]) {
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]
  const way = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
  return { hue: ((way * 180) / Math.PI + 360) % 360, strong: 1 - least / most }
}

describe('the caps', () => {
  it('have the colours of the writing by day', () => {
    const [day] = written
    for (const [i, cap] of caps(false).entries())
      for (const [n, part] of tone(day[i], day[i])(false).entries())
        expect(cap[n]).toBeCloseTo(part, 5)
  })

  it('are the same colours in the evening, only stronger', () => {
    const [, evening] = written
    for (const [i, cap] of caps(true).slice(0, 3).entries()) {
      const ink = hueOf(tone(evening[i], evening[i])(true))
      const { hue, strong } = hueOf(cap)
      expect(Math.abs(hue - ink.hue)).toBeLessThan(12)
      expect(strong).toBeGreaterThan(ink.strong)
    }
  })
})

it('keeps a tone that far from the next one that no rim gets there', () => {
  const across = inks.flatMap((ink) => [
    labelled(ink, 0, 0)[0],
    plastic(ink, 1)[0],
  ])
  for (let i = 1; i < across.length; i++)
    expect(across[i] - across[i - 1]).toBeGreaterThan(i % 2 ? 0 : 10)
  // And what is no label is far from where labels are.
  expect(plastic('blue')[1]).toBeLessThan(-20)
})
