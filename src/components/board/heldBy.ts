/** How far a column is held down to stay in sight beside a longer one. */
export function heldBy(column: HTMLElement) {
  const top = (of: Element) => of.getBoundingClientRect().top
  const surface = column.parentElement!
  const start = parseFloat(getComputedStyle(surface).paddingTop)
  return top(column) - top(surface) - start
}
