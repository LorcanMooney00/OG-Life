import { expect, it } from 'vitest'
import { keepFullest } from './fullest'

/** The page is like this, one after the other. What is it torn out with? */
function after(...pages: string[]) {
  const full = keepFullest(pages[0])
  pages.slice(1).forEach(full.see)
  return full.get()
}
/** This is typed over all that is there, letter by letter, and erased again. */
function typedOver(page: string, words: string) {
  const typed = Array.from(words, (_, i) => words.slice(0, i + 1))
  return after(page, ...typed, ...typed.toReversed().slice(1), '')
}

it('is the page before it was rubbed out, all at once or bit by bit', () => {
  const list = '# Shop\n☐ milk\n☐ eggs'
  expect(after(list, '')).toBe(list)
  expect(after(list, '# Shop\n☐ milk', '# Shop\n☐ mi', '# Shop', '')).toBe(list)
  expect(typedOver('', 'Nettle soup')).toBe('Nettle soup')
})

it('has what was written since the page was opened, and the ticks', () => {
  expect(after('Trip\nmilk', 'Trip\nmilk\neggs', '')).toBe('Trip\nmilk\neggs')
  expect(after('Leave by 9', 'Leave by ', 'Leave by 8', '')).toBe('Leave by 8')
  expect(after('☐ milk\n☐ eggs', '☑ milk\n☐ eggs', '☐ eggs', '')).toBe(
    '☑ milk\n☐ eggs',
  )
})

it('has the words that went before others were written, in their places', () => {
  expect(after('milk\neggs\nbread', 'milk', 'milk\nham', '')).toBe(
    'milk\neggs\nbread\nham',
  )
  expect(typedOver('Door at Mam’s 4417', 'Wednesday')).toBe(
    'Door at Mam’s 4417\nWednesday',
  )
  const [old, fresh] = ['☑ milk\n☑ rice\n☑ washing powder', '☐ jam\n☐ tea']
  expect(after(old, '', '☐ jam', fresh, '')).toBe(old + '\n' + fresh)
})

it('has nothing of a slip of the finger', () => {
  expect(typedOver('Boiler man\nThursdays', 'x')).toBe('Boiler man\nThursdays')
  expect(typedOver('', 'Mi')).toBe('')
})

it('has a line only once when it was moved or came back', () => {
  expect(after('one\ntwo\nthree', 'two\none\nthree', '')).toBe(
    'two\none\nthree',
  )
  const list = '☐ milk\n☐ eggs'
  expect(after(list, 'Thursday', list, 'Thursday', list, '')).toBe(
    list + '\nThursday',
  )
})

it('has a line that the next one begins with', () => {
  expect(typedOver('Milk\nMilk chocolate\nBread', 'Thursday')).toBe(
    'Milk\nMilk chocolate\nBread\nThursday',
  )
})

it('has nothing that was only begun when the phone offered the whole word', () => {
  expect(after('milk', 'milk\nTo', 'milk\nTomatoes', '')).toBe('milk\nTomatoes')
})
