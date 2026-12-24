import { expect, it } from 'vitest'
import { fullest } from './fullest'

/** The page is like this, one after the other. What is it torn out with? */
const after = (...pages: string[]) => pages.reduce(fullest)

it('is the page before it was rubbed out, all at once or bit by bit', () => {
  const list = '# Shop\n☐ milk\n☐ eggs'
  expect(after(list, '')).toBe(list)
  expect(after(list, '# Shop\n☐ milk', '# Shop\n☐ mi', '# Shop', '')).toBe(list)
  expect(after(list, '☐ eggs', '☑ eggs', '')).toBe(list)
})

it('has what was written since the page was opened', () => {
  const [old, more] = ['Trip\nmilk', 'Trip\nmilk\neggs\nSam: tea']
  expect(after(old, 'Trip\nmilk\neggs', more, '')).toBe(more)
  // Rubbed out on purpose is not there again, and a new short list is.
  expect(after('milk\neggs\nbread', 'milk', 'milk\nham', '')).toBe('milk\nham')
  expect(after('last week’s long list', '', 'jam', '')).toBe('jam')
  expect(after('', 'Nettle soup', '')).toBe('Nettle soup')
})

it('has the ticks as they were last', () => {
  expect(after('☐ milk\n☐ eggs', '☑ milk\n☐ eggs', '')).toBe('☑ milk\n☐ eggs')
})

it('is not taken in by a letter that was hit instead', () => {
  expect(after('Boiler man\nThursdays', 'x', '')).toBe('Boiler man\nThursdays')
  expect(after('', 'M', 'Mi', '')).toBe('')
})
