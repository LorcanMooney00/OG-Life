import { expect, it } from 'vitest'
import { fullest, keepFullest } from './fullest'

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
  // Rubbed out on purpose is not there again, and a new list is.
  expect(after('milk\neggs\nbread', 'milk', 'milk\nham', '')).toBe('milk\nham')
  expect(after('milk\neggs\nbread', '', 'jam\nham', '')).toBe(
    'milk\neggs\nbread',
  )
  expect(after('milk\neggs\nbread', '', 'jam\nham\ntea', '')).toBe(
    'jam\nham\ntea',
  )
  expect(after('', 'Nettle soup', '')).toBe('Nettle soup')
})

it('has the ticks as they were last', () => {
  expect(after('☐ milk\n☐ eggs', '☑ milk\n☐ eggs', '')).toBe('☑ milk\n☐ eggs')
})

it('is not taken in by a letter or a word written over the page', () => {
  expect(after('Boiler man\nThursdays', 'x', '')).toBe('Boiler man\nThursdays')
  const packing = '# Packing\n☑ passports\n☐ raincoats\n☐ chargers\nSam: map'
  expect(after(packing, 'Milk', '')).toBe(packing)
  expect(after(packing, 'M', 'Milk', 'Milk and eggs', 'Milk', '')).toBe(packing)
  expect(after('', 'M', 'Mi', '')).toBe('')
})

it('has what came from someone else in the meantime, however little it is', () => {
  const page = keepFullest('milk\neggs\nbread\njam')
  const write = (now: string) => {
    page.write(now)
    page.show(now)
  }
  write('milk')
  page.show('milk\ntea')
  write('milk')
  write('')
  expect(page.get()).toBe('milk\neggs\nbread\njam\ntea')
  // All of it is there again when they write on it while it is bare.
  page.show('milk\ntea\nham')
  write('')
  for (const word of ['eggs', 'bread', 'jam', 'milk', 'tea', 'ham'])
    expect(
      page
        .get()
        .split('\n')
        .filter((line) => line === word),
    ).toEqual([word])
})
