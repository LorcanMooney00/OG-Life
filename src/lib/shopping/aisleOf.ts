import { aisleBrands } from './aisleBrands'
import type { AisleId } from './aisles'
import { aisleWords } from './aisleWords'

/** "Barry's crème-fraîche" as "barrys creme fraiche", to compare it by. */
export const plain = (written: string) =>
  written
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\p{M}'’]/gu, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .replace(/yogh?o?urt/g, 'yoghurt')
    .trim()

const wordsOf = (written: string) =>
  plain(written)
    .split(' ')
    .filter((word) => word !== 'and')

/** The same for one as for many, and for "brocolli" as for "broccoli". */
const single = (word: string) =>
  word
    .replace(/(?:es|e|([^s])s)$/, '$1')
    .replace(/(.)\1/g, '$1')
    .replace(/y$/, 'i')
    .replace(/f$/, 'v')

/** Finds a phrase without its spaces, so that "clingfilm" is "cling film". */
function dictionary(lists: Partial<Record<AisleId, string>>) {
  const known = new Map<string, AisleId>()
  const phrases = Object.entries(lists).flatMap(([aisle, words]) =>
    words
      .split(',')
      .map((word) => [wordsOf(word).join(''), aisle as AisleId] as const),
  )
  // "Mints" are sweets and "mint" is a herb, so a word as written comes first.
  for (const [word, aisle] of phrases) known.set(word, aisle)
  for (const [word, aisle] of phrases)
    if (!known.has(single(word))) known.set(single(word), aisle)
  return (words: string[]) => {
    const phrase = words.join('')
    return known.get(phrase) ?? known.get(single(phrase))
  }
}
const thing = dictionary(aisleWords)
const brand = dictionary(aisleBrands)

/** The phrase that ends last: "chocolate chip cookies" are cookies. */
function last(words: string[], look: typeof thing): AisleId | undefined {
  for (let to = words.length; to > 0; to--)
    for (let from = Math.max(0, to - 4); from < to; from++) {
      const aisle = look(words.slice(from, to))
      if (!aisle) continue
      if (aisle !== 'produce') return aisle
      // In "yoghurt strawberry" the fruit is the flavour, not in "beef tomato".
      const before = last(words.slice(0, from), look)
      return before && before !== 'meat' ? before : aisle
    }
}

/** What comes after these is only about the thing before them. */
const about = /^(?:for|with|in|from)$/

function lookUp(written: string): AisleId {
  // "Juice (apple)" and "juice - apple" are juice with something about it.
  const words = wordsOf(written.replace(/\(| [-–—] /g, ' with '))
  const said = words.join(' ').replace('hot dog', 'hotdog')
  if (/\bfrozen\b/.test(said)) return 'frozen'
  if (/\b(?:dog|cat|puppy|kitten)s?\b/.test(said)) return 'pets'
  const until = words.findIndex((word, at) => at > 0 && about.test(word))
  const found =
    thing(words) ??
    last(words, brand) ??
    (until > 0 ? last(words.slice(0, until), thing) : undefined) ??
    last(words, thing) ??
    'other'
  if (/\bbaby\b/.test(said) && !/produce|meat/.test(found)) return 'baby'
  if (/\bfresh\b/.test(said) && found === 'cupboard') return 'chilled'
  // Fruit, fish or milk that keeps is not with the fresh.
  const keeps =
    /\b(?:tin|tins|tinned|jars?|jarred|dried|pickled|cans? of|in (?:\w+ )?(?:juice|syrup|brine|oil|sauce))\b/
  return keeps.test(said) && /produce|meat|dairy|other/.test(found)
    ? 'cupboard'
    : found
}

const answers = new Map<string, AisleId>()

/** The aisle that something is in, going by what was written. */
export function aisleOf(written: string): AisleId {
  let aisle = answers.get(written)
  if (!aisle) answers.set(written, (aisle = lookUp(written)))
  return aisle
}
