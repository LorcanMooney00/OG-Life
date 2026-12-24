/** Words that say nothing about a page, unless they are all that is asked for. */
const small = new Set('a about an and for in is of on that the'.split(' '))

/** Without capitals, accents, apostrophes and dashes: nobody is sure of those. */
export const plain = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘–—-]/g, '')

/** Each word that is looked for, on its own. They may stand in any order. */
export function asked(find: string): string[] {
  const words = plain(find)
    // Phones put a full stop after a word when the space bar is tapped twice.
    .split(/[\s,;:!?"“”()]+|\.(?=\s|$)/)
    .filter(Boolean)
  const telling = words.filter((word) => !small.has(word))
  return telling.length ? telling : words
}

/** What comes before the word that was found, that word, and what comes after. */
export type Cut = [before: string, found: string, after: string]

/**
 * A line, cut around the first of these words that is in it. With more than
 * `room` letters before that word, the line begins shortly before it.
 */
export function cut(line: string, words: string[], room: number): Cut {
  const text = line.normalize('NFC')
  const whole = plain(text)
  const word = words.find((w) => whole.includes(w))
  if (!word) return [text, '', '']
  // For each letter of the plain words, where it stands in the line itself.
  const places: { from: number; to: number }[] = []
  let letters = ''
  let from = 0
  for (const letter of text) {
    const to = from + letter.length
    for (const part of plain(letter).split('')) {
      letters += part
      places.push({ from, to })
    }
    from = to
  }
  const at = letters.indexOf(word)
  const start = places[at].from
  const end = places[at + word.length - 1].to
  const first = start > room ? text.lastIndexOf(' ', start - room + 4) + 1 : 0
  return [
    (first ? '… ' : '') + text.slice(first, start),
    text.slice(start, end),
    text.slice(end),
  ]
}
