import { expect, it } from 'vitest'
import { plain } from './plain'

it('leaves out what nobody is sure of', () => {
  expect(plain('Wi-Fi at Séamus’s Café')).toBe('wifi at seamuss cafe')
})
