import { expect, it } from 'vitest'
import { colourOf, PENS } from './ink'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../books/board/pens.css', import.meta.url),
  'utf8',
)
/** The colours that the page has for the pens, by day and in the evening. */
const looks = [...css.matchAll(/^(?::root\S+ )?\.board \{([^}]*)\}/gm)]
  .map(([, lines]) =>
    Object.fromEntries(
      [...lines.matchAll(/--(\w+): (#\w{6});/g)].map(([, pen, hex]) => [
        pen,
        hex,
      ]),
    ),
  )
  .filter(({ black }) => black)

it.each(Object.keys(PENS))('writes in the %s of the page', (pen) => {
  expect(looks).toHaveLength(2)
  expect([false, true].map((isDark) => colourOf(pen, isDark))).toEqual(
    looks.map((colours) => colours[pen]),
  )
})

it('leaves a colour that no pen has as it is', () => {
  expect(colourOf('rgb(7, 120, 74)', true)).toBe('rgb(7, 120, 74)')
})
