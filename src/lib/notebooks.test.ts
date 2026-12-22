import { describe, expect, it } from 'vitest'
import { bindings } from './bindings'
import { cloths, lookOf, together } from './notebooks'

const me = { name: 'Alex' }
const sam = { name: 'Sam' }

describe('notebooks', () => {
  it('joins names the way you would write them', () => {
    expect(together(['Alex'])).toBe('Alex')
    expect(together(['Alex', 'Sam'])).toBe('Alex & Sam')
    expect(together(['Alex', 'Sam', 'Jo'])).toBe('Alex, Sam & Jo')
  })
  it('keeps the original books until something is changed', () => {
    const look = lookOf({ title: '' }, me, [sam])
    expect(look.covers.map((c) => c.cloth)).toEqual(
      bindings.map((b) => b.cloth),
    )
    expect(look.covers[2]).toMatchObject({
      name: 'Shopping',
      plate: 'Alex & Sam',
    })
    expect([look.hand, look.paper]).toEqual(['everyday', 'plain'])
  })
  it('uses the chosen name, cloth and space name', () => {
    const { covers } = lookOf(
      {
        title: 'The Burrow',
        books: { shopping: { name: ' Groceries ', cloth: cloths[6][1] } },
      },
      me,
      [sam],
    )
    expect(covers[2]).toEqual({
      name: 'Groceries',
      cloth: cloths[6][1],
      plate: 'The Burrow',
      owner: 'Alex & Sam',
    })
  })
  it('never puts a partner on the Personal book', () => {
    const { covers } = lookOf({ title: 'The Burrow' }, me, [sam])
    expect(covers[4]).toMatchObject({ plate: 'Alex', owner: 'Alex' })
  })
  it('offers lined paper', () => {
    expect(lookOf({ title: '', paper: 'lined' }, me, []).paper).toBe('lined')
  })
  it('ignores saved choices it does not recognise', () => {
    const saved = {
      title: '',
      hand: 'toString',
      paper: 'gone',
      books: { home: { name: '  ', cloth: 'red' } },
    } as unknown as Parameters<typeof lookOf>[0]
    const look = lookOf(saved, me, [])
    expect([look.hand, look.paper]).toEqual(['everyday', 'plain'])
    expect(look.covers[0]).toMatchObject({
      name: 'Overview',
      cloth: bindings[0].cloth,
    })
  })
})
