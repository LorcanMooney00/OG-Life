import { describe, expect, it } from 'vitest'
import { bodyOf, hasWords, linesOf, ticksIn, wordsIn } from './lines'

describe('the lines of a page', () => {
  it('knows a line by the mark before it', () => {
    expect(linesOf('Cork\n# For Mam\n☐ Scissors\n☑ Tickets')).toEqual([
      { kind: 'plain', text: 'Cork' },
      { kind: 'heading', text: 'For Mam' },
      { kind: 'open', text: 'Scissors' },
      { kind: 'ticked', text: 'Tickets' },
    ])
  })

  it.each([
    'Spare key is with Mrs Byrne',
    '☐ milk\n☑ eggs\n# For Mam\nplain',
    '☐ \nmilk',
    '\n\nmilk\n\neggs',
    '#7 is the blue door\n☐milk\n\\ x',
    '\\# 4 Main Street\n\\\\☐ twice',
    ' ☐ after a space\n☐  two spaces',
  ])('gives back exactly what was kept: %j', (body) =>
    expect(bodyOf(linesOf(body))).toBe(body),
  )

  it.each(['# 4 Main Street', '☐ is a box', '☑', '\\# 4', '\\\\☐ x', '\\'])(
    'leaves plain words plain that look like a mark: %j',
    (text) => {
      const line = { kind: 'plain', text } as const
      expect(linesOf(bodyOf([line]))).toEqual([line])
    },
  )

  it('takes a mark alone for a line with nothing beside it', () =>
    expect(linesOf('☐\n#\n☑')).toEqual([
      { kind: 'open', text: '' },
      { kind: 'heading', text: '' },
      { kind: 'ticked', text: '' },
    ]))

  it('leaves out the empty lines at the end, also those with a box', () => {
    expect(bodyOf(linesOf('milk\n\n☐ \n# \n  '))).toBe('milk')
    expect(bodyOf(linesOf('☐ \n\n'))).toBe('')
    expect(bodyOf([])).toBe('')
  })

  it('counts only the boxes with words beside them', () =>
    expect(ticksIn(linesOf('Cork\n☐ milk\n☐ \n☑ eggs\n☑  '))).toHaveLength(2))

  it('says what is written, whatever is ticked, headed or left empty', () => {
    const words = 'milk\neggs'
    for (const body of [
      '☐ milk\n☐ eggs',
      '# milk\n\n  eggs ',
      '☑ milk\neggs\n',
    ])
      expect(wordsIn(body)).toBe(words)
    expect(wordsIn('☐ \n\n# ')).toBe('')
    expect(linesOf(' ').some(hasWords)).toBe(false)
  })
})
