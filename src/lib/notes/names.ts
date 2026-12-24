import { hasWords, isTick, ticksIn, type Line } from './lines'

/**
 * A short first line with something under it is the page's name. A long one is only
 * the first thing written. With boxes there is less room, as what is left to tick is
 * said across from it.
 */
export function isNamed([first, ...rest]: Line[]): boolean {
  if (first.text.length > (rest.some(isTick) ? 23 : 28)) return false
  return (
    first.kind === 'heading' ||
    (first.kind === 'plain' && hasWords(first) && rest.length > 0)
  )
}

/** The first words on a page. A list that starts with a box is named by its things. */
export function nameOf(lines: Line[]): string {
  const first = lines.find(hasWords)
  if (!first) return ''
  return isTick(first)
    ? ticksIn(lines)
        .map(({ text }) => text.trim())
        .join(', ')
    : first.text.trim()
}
