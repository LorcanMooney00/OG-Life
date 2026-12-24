import { aisleOf } from './aisleOf'
import { readAmount } from './readAmount'

/** Something to get, and how many: "2", "500g", "2 tins", or null. */
export type Written = { name: string; quantity: string | null }

// Match the database limits, so a thing can't be accepted and then refused.
export const MAX_ITEM_NAME = 300
export const MAX_QUANTITY = 120

/** No name starts like this, so that was no amount: "7 up", "3 in 1 oil". */
const noName = new RegExp(
  '^(?:[%&]|(?:an?|and|by|for|from|in|of|on|or|plus|to|up|with|alive|bean|' +
    'cal|cm|euro|fat|foil|inch|mg|mm?|noodle|opener|piece|pin|ply|post|seas|' +
    'spice|way|(?:amp|day|hour|min|minute|month|volt|watt|year)s?)(?= |$))|' +
    '(?: and|&) (?:\\d|an? )',
  'i',
)
/** A number after one of these is part of the name: "size 4", "omega 3". */
const numbered = new RegExp(
  '(?:^| )(?:age|aptamil|b|factor|heinz|nappies|no\\.?|number|omega|pampers|' +
    'size|spf|stage|step|type|vitamin(?: [a-z])?|wd|and|for|of|or|to)$|[€£$#]$',
  'i',
)

/** Takes the amount off the front of the words, or else off the back. */
function read(piece: string): Written {
  const words = piece
    // "500g mince x2" says the same as "2 x 500g mince".
    .replace(/^((?:.* )?[^\d ]+) [x×*] ?(\d{1,3})$/i, '$2 x $1')
    .split(/ |(?=\()/)
  const part = (from: number, to?: number) => words.slice(from, to).join(' ')
  const trim = (name: string) => name.replace(/^[ :=–—-]+|[ :=–—-]+$/g, '')
  const lengths = [6, 5, 4, 3, 2, 1].filter((n) => n < words.length)
  for (const n of lengths) {
    const quantity = readAmount(part(0, n))
    const name = trim(part(n))
    if (quantity && name && !noName.test(name)) return { name, quantity }
  }
  for (const n of lengths) {
    const said = part(-n)
    const quantity = readAmount(said)
    const name = trim(part(0, -n))
    // "After Eight" and "Heinz 57" are names, and nobody wants 57 of a thing.
    if (/^[a-z]+$/i.test(said) || Number(said) > 30) continue
    if (/^\d/.test(said) && numbered.test(name)) continue
    if (quantity && name) return { name, quantity }
  }
  return { name: part(0), quantity: null }
}

/**
 * Out of a tin it is another thing than fresh, and on another shelf: "2 tins of
 * tomatoes" are two tinned tomatoes.
 */
export function outOfTin({ name, quantity }: Written): Written {
  const [, many, holder] = /^(.+) (tin|can|jar)s?$/.exec(quantity ?? '') ?? []
  if (!holder || !/produce|meat/.test(aisleOf(name))) return { name, quantity }
  // "Tomatoes", but not "San Marzano tomatoes" or "BBQ beans".
  const small = name.replace(/^\p{Lu}(?=[^\p{Lu}]*$)/u, (letter) =>
    letter.toLowerCase(),
  )
  return {
    name: `${holder === 'jar' ? 'Jarred' : 'Tinned'} ${small}`,
    quantity: many,
  }
}

/** Bullets, numbers and boxes, as pasted lists have before each thing. */
const mark =
  /^(?:[-–—+*•·◦▪●○■□☐☑☒✓✔✅ ]|\uFE0F|\[[ x]?\]|\d{1,3}[.)](?!\d)|and )+/iu

/**
 * Commas part one thing from the next, but not in "1,5l" or in brackets. A
 * piece is far longer than any name, and still short enough to read quickly.
 */
const pieces = (text: string) =>
  text
    .replace(/\([^()\n]*\)|\d,(?=\d)|[,;]/g, (found) =>
      /^[,;]$/.test(found) ? '\n' : found,
    )
    .split(/[\r\n\u2028\u2029]+/)
    .map((piece) => piece.replace(/\s+/g, ' ').slice(0, 1000))
    .map((piece) => piece.replace(mark, '').replace(/[.* ]+$/, ''))
    .filter((piece) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(piece))
    // A heading in a pasted list, such as "Dairy:".
    .filter((piece) => !piece.endsWith(':'))

/** "milk" to "Milk", but "iPhone cable" as it is. */
const capital = (name: string) =>
  name.replace(/^\p{Ll}(?!\S*\p{Lu})/u, (letter) => letter.toUpperCase())
const cut = (text: string, most: number) =>
  [...text].slice(0, most).join('').trim()

/** What is on a written line or a pasted list, each thing once. */
export function readLine(text: string): Written[] {
  const things: Written[] = []
  for (const piece of pieces(text)) {
    const last = things.at(-1)
    // "Mince, 500g" is one thing.
    const alone = last && !last.quantity ? readAmount(piece) : null
    if (last && alone) things.pop()
    const { name, quantity } = outOfTin(
      last && alone ? { name: last.name, quantity: alone } : read(piece),
    )
    things.push({
      name: cut(capital(name), MAX_ITEM_NAME),
      quantity: quantity && cut(quantity, MAX_QUANTITY),
    })
  }
  const list = new Map<string, Written>()
  for (const thing of things) {
    const twin = list.get(thing.name.toLowerCase())
    if (twin) twin.quantity ??= thing.quantity
    else list.set(thing.name.toLowerCase(), thing)
  }
  return [...list.values()]
}
