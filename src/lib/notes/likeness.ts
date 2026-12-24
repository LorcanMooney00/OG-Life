import type { Line } from './lines'

const isLetter = (letter = '') => /[\p{L}\p{N}]/u.test(letter)
const cutsAWord = (inside?: string, outside?: string) =>
  isLetter(inside) && isLetter(outside)

/** Whether `part` is in it, and not by chance, as "rice" is in "prices". */
export function holds(whole: string, part: string): boolean {
  for (let i = whole.indexOf(part); i >= 0; i = whole.indexOf(part, i + 1))
    if (
      !cutsAWord(part[0], whole[i - 1]) &&
      !cutsAWord(part.at(-1), whole[i + part.length])
    )
      return true
  return false
}

const found = new WeakMap<Line, Set<string>>()
function wordsOf(line: Line) {
  let words = found.get(line)
  if (!words) {
    words = new Set(line.text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    found.set(line, words)
  }
  return words
}

export function shareAWord(a: Line, b: Line): boolean {
  const words = wordsOf(b)
  return [...wordsOf(a)].some((word) => words.has(word))
}

/** Whether one is likely the other after some of it was changed. */
export function isLike(a: Line, b: Line): boolean {
  const [short, long] = a.text.length < b.text.length ? [a, b] : [b, a]
  const [few, many] = [short.text, long.text]
  // A change in one place, also in the middle of a word.
  let start = 0
  while (start < few.length && few[start] === many[start]) start++
  let end = 0
  while (
    end < few.length - start &&
    few[few.length - 1 - end] === many[many.length - 1 - end]
  )
    end++
  if ((start + end) * 2 >= many.length || holds(many, few)) return true

  // Changes here and there in a longer line leave more than half of its words.
  const [some, others] = [wordsOf(short), wordsOf(long)]
  const most = Math.max(some.size, others.size)
  if (Math.min(some.size, others.size) * 2 <= most) return false
  let shared = 0
  for (const word of some) if (others.has(word)) shared++
  return shared * 2 > most
}
