import { afterAll, expect, it, vi } from 'vitest'
import { hands, type Hand } from '../../lib/notebooks'
import { askForLetters } from './letters'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../books/board/letters.css', import.meta.url),
  'utf8',
)
afterAll(() => void vi.unstubAllGlobals())

it.each(Object.keys(hands) as Hand[])(
  'asks for just what the board is written in: %s',
  (hand) => {
    const asked = new Set<string>()
    const load = async (font: string) => asked.add(font.split('"')[1])
    vi.stubGlobal('document', { fonts: { load } })
    askForLetters(hand)
    const [, after] = css.split(`[data-hand='${hand}'] .board-flow {`)
    const used = after.split('}')[0].matchAll(/'(Board .+?)'/g)
    expect(asked).toEqual(new Set(Array.from(used, ([, family]) => family)))
  },
)
