import { expect, it } from 'vitest'
import { tone } from '../room/paint'
import { DAY, ENAMEL, EVENING, type Shine } from './laminate'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../books/board/pens.css', import.meta.url),
  'utf8',
)
/** How light each pen writes, by day and in the evening. */
const written = css.split('}').map((rules) => (ink: string) => {
  const [, colour] = rules.match(`--${ink}: (#[0-9a-f]{6})`)!
  return seen(tone(colour, colour)(false))
})
/** How light a colour is to the eye. */
function seen([r, g, b]: number[]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const apart = (one: number, other: number) =>
  (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)

/** How well one has to be able to read each of them. */
const LEAST = { black: 7, blue: 7, green: 7, red: 4.5, worn: 4.5 }
/** What the lamp of the room leaves of its light at the far end of the board, as measured. */
const FAR = 0.965
/** The most that one spot can get of all: glass under the sky, right at a lamp. */
const most = ({ high, frame, glass, around, lamp, glow }: Shine) =>
  [high, frame, glass, glass.map((n) => n * 0.06), around, around, lamp, glow]
    .map(seen)
    .reduce((sum, light) => sum + light)

it('can be read everywhere by day, also where the board is darkest', () => {
  const darkest = seen(ENAMEL(false)) * FAR + seen(DAY.low)
  for (const [ink, least] of Object.entries(LEAST))
    expect(apart(written[0](ink), darkest), ink).toBeGreaterThan(least)
})
it('can be read everywhere in the evening, also right in the light of a lamp', () => {
  const lightest = seen(ENAMEL(true)) + most(EVENING)
  for (const [ink, least] of Object.entries(LEAST))
    expect(apart(written[1](ink), lightest), ink).toBeGreaterThan(least)
})
it('leaves enough room up to white for a window to be seen in it', () => {
  const bare = seen(ENAMEL(false))
  expect(bare).toBeLessThan(0.82)
  // What is lighter than the screen gets lost.
  expect(bare + most(DAY)).toBeLessThan(1.12)
})
