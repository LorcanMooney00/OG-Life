import { aisleBrands } from './aisleBrands'
import { plain } from './aisleOf'
import { aisleWords } from './aisleWords'

/** With a space before every word, so that each is found by how it begins. */
const asTyped = (text: string) => ' ' + plain(text).replace(/yogh/g, 'yog')

/** What is usual in any aisle comes before what is rare in the first one. */
const inTurn = (lists: string[]) =>
  lists
    .flatMap((words) =>
      words.split(',').map((word, place) => ({ word, place })),
    )
    .sort((a, b) => a.place - b.place)
    .map(({ word }) => ({
      word: word.trim().replace(/\s+/g, ' '),
      text: asTyped(word),
    }))

const known = [
  ...inTurn(Object.values(aisleWords)),
  ...inTurn(Object.values(aisleBrands)),
]

/** What begins with the letters typed, then what has a word that does. */
export function suggestWords(typed: string, limit = 6): string[] {
  const start = asTyped(typed)
  if (start.length < 3) return []
  const found = known.filter(({ text }) => text.includes(start))
  return [
    ...found.filter(({ text }) => text.startsWith(start)),
    ...found.filter(({ text }) => !text.startsWith(start)),
  ]
    .slice(0, limit)
    .map(({ word }) => word)
}
