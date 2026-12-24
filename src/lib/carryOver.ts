/* A day in the month is narrow, so a long word may need two lines. This finds
   where to carry it over, as you would by hand. */

const SOFT_HYPHEN = '\u00ad'

/** Two letters that are said as one, or that start a syllable together. */
const PAIR = /(?:[cgpstw]h|[bcdfgpt]r|[bcfgp]l)$/

/** "Christ-mas", "Appoint-ment": three letters or more on either line. */
function markSyllables(word: string) {
  const plain = word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  if (plain.length !== word.length) return word
  let marked = ''
  let done = 0
  for (const { 0: between, index } of plain.matchAll(/[^aeiouy]+/g)) {
    const rest = plain.slice(index + between.length)
    if (!index || !rest) continue
    let at = index + between.length - 1
    if (between.length > 1 && PAIR.test(between)) at--
    // "Clean-ing" and "week-end", where one letter belongs to what is before it.
    if (
      between.length === 1 &&
      (/^ings?$/.test(rest) ||
        /(?:ee|oo|ea|ai|oa)[^w]$/.test(plain.slice(0, index + 1)))
    )
      at++
    // An "e" that is not said is no syllable of its own.
    const next = plain.slice(at).replace(/(?:[gq]u)?e[ds]?$/, '')
    if (at < 3 || plain.length - at < 3 || !/[aeiouy]/.test(next)) continue
    marked += word.slice(done, at) + SOFT_HYPHEN
    done = at
  }
  return marked + word.slice(done)
}

/** A long word starts a line of its own, and is split only if it has to be. */
export const carryOver = (name: string) =>
  name.replace(
    /(\s*)(\p{L}{7,})/gu,
    (_, gap: string, word: string) => (gap && '\n') + markSyllables(word),
  )
