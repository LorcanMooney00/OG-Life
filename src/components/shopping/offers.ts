import { plain } from '../../lib/shopping/aisleOf'
import { eachOnce, nameKey } from '../../lib/shopping/list'
import { readLine } from '../../lib/shopping/readLine'
import { suggestWords } from '../../lib/shopping/suggestWords'
import type { ShoppingItem } from '../../types'

export type Offer = {
  name: string
  quantity?: string | null
  /** On the list already. */
  listed: boolean
}

const MOST = 6

/** What comes before the last comma, and the amount and name after it. */
export function pieces(text: string) {
  // Not the comma in "1,5l", nor one inside brackets, as `readLine` has it.
  const last = /(?:\([^()]*\)|\((?![^()]*\))|\d,(?=\d)|[^,;(])*$/.exec(
    text,
  )!.index
  const [thing] = readLine(text.slice(last))
  return {
    before: text.slice(0, last),
    amount: thing?.quantity ?? null,
    name: thing?.name ?? '',
  }
}

/**
 * Words for what is being written: first what was written before, with the amount
 * it had, and then what is usual in a shop. No name comes twice.
 */
export function offers(items: ShoppingItem[], text: string): Offer[] {
  const { amount, name } = pieces(text)
  const start = ' ' + plain(name)
  if (start.length < 2) return []
  const found = eachOnce(items)
    .map((item) => ({ item, at: (' ' + plain(item.name)).indexOf(start) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => +(a.at > 0) - +(b.at > 0))
    .map(({ item }) => item)
  const taken = new Set(found.map((item) => nameKey(item.name)))
  return [
    ...found.map(({ name, quantity, purchased }) => ({
      name,
      // The amount on the line is the one that counts.
      quantity: purchased && amount ? null : quantity,
      listed: !purchased,
    })),
    ...suggestWords(name, MOST)
      .filter((word) => !taken.has(nameKey(word)))
      .map((word) => ({ name: word, listed: false })),
  ].slice(0, MOST)
}
