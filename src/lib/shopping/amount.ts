/** As it is saved. Left blank, it is one. */
export const normalizeQuantity = (quantity: string | null | undefined) =>
  quantity?.trim() || '1'

/** How many, as it is noted beside a word. One of something needs no note. */
export function noted(quantity: string | null | undefined) {
  const text = quantity?.trim() ?? ''
  if (text === '1') return ''
  return /^\d+([.,]\d+)?$/.test(text) ? '×\u2009' + text : text
}

/** Too long for the end of a line, so it goes on under the word. */
export const isLong = (note: string) => note.length > 9

/** One more, or one fewer. Undefined if there is no such number, as after 500g. */
export function step(quantity: string, by: 1 | -1) {
  const next = Number(quantity) + by
  return /^\d{1,3}$/.test(quantity.trim()) && next > 0
    ? String(next)
    : undefined
}
