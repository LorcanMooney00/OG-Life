import type { Row } from './divide'

/** A row where it stands on the page. */
export type Written = Row & {
  el: HTMLElement
  /** What a column begins with: the whole section, if the row is the first in it. */
  head: HTMLElement
}

/** What says something about the rows after it. */
const HEADING = 'h2, .week-heading, .measure, .date-entry'

const childrenOf = (el: Element) => [...el.children] as HTMLElement[]
/** Not a slip that lies over the page, nor words for a screen reader. */
const isSeen = (el: HTMLElement) => !el.matches('dialog') && el.offsetHeight > 1

/** How far down an area something is, however far back the reader stands. */
function topIn(area: Element, el: HTMLElement): number {
  const parent = el.offsetParent as HTMLElement | null
  return el.offsetTop + (parent && parent !== area ? topIn(area, parent) : 0)
}

/** What is written in an area, from its top to its foot. */
export function rowsOf(area: HTMLElement): Written[] {
  const rows: Written[] = []
  const add = (el: HTMLElement, begins: Row['begins'], head = el) => {
    const top = topIn(area, el)
    const isHeading = el.matches(HEADING)
    rows.push({
      ...{ el, head, begins, isHeading },
      ...{ top, bottom: top + el.offsetHeight },
    })
  }
  for (const part of childrenOf(area.firstElementChild!).filter(isSeen)) {
    if (!part.matches('section')) {
      add(part, 'section')
      continue
    }
    const [first, ...others] = childrenOf(part)
      .flatMap((el) => (el.matches('.daily-lines') ? childrenOf(el) : [el]))
      .filter(isSeen)
    if (first) add(first, 'section', part)
    for (const el of others) add(el, el.querySelector('h3') ? 'part' : 'row')
  }
  // The first list of an area goes on beside its first line, not beside its heading.
  const line = rows.findIndex(({ isHeading }) => !isHeading)
  if (line > 0 && rows[0].head.matches('section'))
    for (const row of rows.slice(line)) {
      if (row.begins !== 'row') break
      row.lead = rows[line].top - rows[0].top
    }
  return rows
}
