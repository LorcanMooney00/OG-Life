import { expect, it } from 'vitest'
import { carryOver } from './carryOver'

const split = (name: string) => carryOver(name).replaceAll('\u00ad', '-')

it('carries a long word over between its syllables', () => {
  expect(split('Christmas')).toBe('Christ-mas')
  expect(split('Swimming')).toBe('Swim-ming')
  expect(split('Cleaning')).toBe('Clean-ing')
  expect(split('Weekend')).toBe('Week-end')
  expect(split('Takeaway')).toBe('Takea-way')
  expect(split('Appointment')).toBe('Appoint-ment')
  expect(split('Hairdresser')).toBe('Hair-dres-ser')
  expect(split('Aoibheann')).toBe('Aoib-heann')
})

it('leaves no letter or two, and no silent "e", alone on a line', () => {
  expect(split('Pancakes')).toBe('Pan-cakes')
  expect(split('Boutique')).toBe('Bou-tique')
  expect(split('Theatre')).toBe('Theatre')
  expect(split('Rhythms')).toBe('Rhythms')
})

it('starts a long word on a line of its own, and leaves short ones be', () => {
  expect(split("Christmas dinner at Mam's")).toBe("Christ-mas dinner at Mam's")
  expect(split("Nora's birthday")).toBe("Nora's\nbirth-day")
  expect(split('Bins out')).toBe('Bins out')
  expect(split('')).toBe('')
})
