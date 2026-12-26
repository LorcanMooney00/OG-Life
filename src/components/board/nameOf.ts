import type { Column } from './areas'
import type { Written } from './rowsOf'

/** What a sign needs to know of a column. */
export type Named = {
  /** What is written at its top, or the list that goes on there. */
  name: string
  /** For a list that goes on there: how much of it is left from here on. */
  more: number
}
export type Sign = { words: string; to: number }

const LINE = '.event-line, .writing-line'

const nameOf = (el?: Element | null) =>
  el?.closest<HTMLElement>('[data-sign]')?.dataset.sign ??
  el?.querySelector('.underlined')?.textContent ??
  ''

/** What the columns are called. */
export const namesOf = (columns: Column[]): Named[] =>
  columns.map(({ area, rows }, i) => {
    // All of it was ticked off only just now.
    if (!rows.length) return { name: '', more: 0 }
    const sectionOf = ({ el }: Written) => el.closest('section')
    const [first] = rows
    const section = sectionOf(rows.find(sectionOf) ?? first)
    const rest = columns
      .slice(i)
      .filter((column) => column.area === area)
      .flatMap((column) => column.rows)
      .filter((row) => sectionOf(row) === section && row.el.matches(LINE))
    return {
      name: nameOf(first.begins === 'part' ? first.el : section),
      more: first.begins === 'row' ? rest.length : 0,
    }
  })

/** What a sign beside a column says: what there is that way. */
export function signOf(
  names: Named[],
  at: number,
  way: -1 | 1,
): Sign | undefined {
  const there = names
    .map((column, to) => ({ ...column, to }))
    .filter(({ to, name }) => (to - at) * way > 0 && name)
  if (way < 0) there.reverse()
  if (!there.length) return
  const [{ name, more, to }] = there
  return { words: more && way > 0 ? more + ' more' : name, to }
}
