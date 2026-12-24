import { describe, expect, it } from 'vitest'
import { linesOf } from './lines'
import { isNamed, nameOf } from './names'

const named = (body: string) => isNamed(linesOf(body))
const name = (body: string) => nameOf(linesOf(body))

describe('the name of a page', () => {
  it('is a short first line with something under it', () => {
    expect(named('Boiler man\nPat comes on Thursdays')).toBe(true)
    expect(named('Boiler man\n')).toBe(true)
    expect(named('Boiler man')).toBe(false)
    expect(named('\nBoiler man')).toBe(false)
  })
  it('can be a heading on its own', () => {
    expect(named('# Boiler man')).toBe(true)
  })
  it('is not a long line, and has less room beside what is left to tick', () => {
    expect(named('x'.repeat(28) + '\nmore')).toBe(true)
    expect(named('x'.repeat(29) + '\nmore')).toBe(false)
    expect(named('x'.repeat(23) + '\n☐ milk')).toBe(true)
    expect(named('x'.repeat(24) + '\n☐ milk')).toBe(false)
  })
  it('is never a thing to tick', () =>
    expect(named('☐ milk\n☐ eggs')).toBe(false))
})

describe('what a page is called', () => {
  it('is what stands first on it', () => {
    expect(name('\n  \n Spare key \nis with Mrs Byrne')).toBe('Spare key')
    expect(name('# For Mam\n☐ scissors')).toBe('For Mam')
  })
  it('is its things when it starts with a box', () =>
    expect(name('☐ \n☑ milk\nand\n☐ eggs ')).toBe('milk, eggs'))
  it('is nothing on a page without words', () =>
    expect(name('\n☐ \n# ')).toBe(''))
})
