import { expect, test } from 'vitest'
import { inShort } from './inShort'

test.each([
  [['Dentist'], '“Dentist”'],
  [['Dentist', 'Milk'], '“Dentist” and “Milk”'],
  [['Dentist', 'Milk', 'Run'], '“Dentist”, “Milk” and 1 more'],
  [['Dentist', '', 'Milk', 'Run', ''], '“Dentist”, “Milk” and 3 more'],
  [['', 'Milk'], '“Milk” and 1 more'],
  [[''], 'A page'],
  [['', ''], '2 pages'],
  [
    ['Ask the landlord about the boiler and the back door'],
    '“Ask the landlord about the boiler and t…”',
  ],
])('says %j in short', (names, words) => expect(inShort(names)).toBe(words))
