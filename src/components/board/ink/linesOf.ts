/** Some words that are in one line on the page, and where. */
export type Line = { text: string; box: DOMRect }

/** The lines that a piece of text is broken into. Nearly all of them are one. */
export function linesOf(node: Text): Line[] {
  const { data } = node
  const range = document.createRange()
  const between = (from: number, to: number) => {
    range.setStart(node, from)
    range.setEnd(node, to)
    return range.getClientRects()
  }
  const from = data.search(/\S/)
  if (from < 0) return []
  const whole = between(from, data.trimEnd().length)
  if (whole.length < 2)
    return whole.length ? [{ text: plain(data), box: whole[0] }] : []

  // It is only broken between two words, or in one that is longer than the line.
  const lines: { from: number; to: number; top: number }[] = []
  for (const { index, 0: word } of data.matchAll(/\S+/g))
    for (const [first, last] of piecesOf(index, word.length, between)) {
      const { top } = between(first, last)[0] ?? { top: -Infinity }
      const line = lines.at(-1)
      if (line && Math.abs(line.top - top) < 2) line.to = last
      else lines.push({ from: first, to: last, top })
    }
  return lines.flatMap(({ from, to }) => {
    const [box] = between(from, to)
    return box ? { text: plain(data.slice(from, to)), box } : []
  })
}

/** A word, or its letters if it goes over more than one line. */
function piecesOf(
  index: number,
  length: number,
  between: (from: number, to: number) => DOMRectList,
) {
  if (between(index, index + length).length < 2)
    return [[index, index + length]]
  return Array.from({ length }, (_, i) => [index + i, index + i + 1])
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim()
