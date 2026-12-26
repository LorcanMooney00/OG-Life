import type { Column } from './areas'
import type { Written } from './rowsOf'

/** What a sign needs to know of a column. */
export type Named = {
  /** What is written at its top, or the list that goes on there. */
  name: string
  /** Someone else wrote something there. */
  isNews: boolean
  /** For a list that goes on there: how much of it is left from here on. */
  more: number
}
export type Sign = { words: string; isNews: boolean; to: number }

const LINE = '.event-line, .writing-line, .activity-row'

const nameOf = (el?: Element | null) =>
  el?.closest<HTMLElement>('[data-sign]')?.dataset.sign ??
  el?.querySelector('.underlined')?.textContent ??
  ''

/** What the columns are called. */
export const namesOf = (columns: Column[]): Named[] =>
  columns.map(({ area, rows }, i) => {
    // All of it was ticked off only just now.
    if (!rows.length) return { name: '', isNews: false, more: 0 }
    const sectionOf = ({ el }: Written) => el.closest('section')
    const news = rows.find(({ el }) => el.matches('[data-news]'))
    const [first] = rows
    const section = sectionOf(rows.find(sectionOf) ?? first)
    const rest = columns
      .slice(i)
      .filter((column) => column.area === area)
      .flatMap((column) => column.rows)
      .filter((row) => sectionOf(row) === section && row.el.matches(LINE))
    return {
      name: nameOf(
        news ? sectionOf(news) : first.begins === 'part' ? first.el : section,
      ),
      isNews: !!news,
      more: first.begins === 'row' && !news ? rest.length : 0,
    }
  })

/**
 * What a sign beside a column says: what there is that way, or first of all what is
 * new, however far away that is.
 */
export function signOf(
  names: Named[],
  at: number,
  way: -1 | 1,
): Sign | undefined {
  const there = names
    .map((column, to) => ({ ...column, to }))
    .filter(({ to, name }) => (to - at) * way > 0 && name)
  if (way < 0) there.reverse()
  const next = there.find(({ isNews }) => isNews) ?? there[0]
  if (!next) return
  const { name, more, isNews, to } = next
  return { words: more && way > 0 ? more + ' more' : name, isNews, to }
}
