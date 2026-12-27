import { tallOf, type Row } from './divide'

/** Sections of so many lines each, with a heading, 20px apart. */
export const write = (...sections: number[]) => {
  const rows: Row[] = []
  let top = 0
  const add = (tall: number, begins: Row['begins'], isHeading: boolean) => {
    rows.push({ top, bottom: top + tall, begins, isHeading })
    top += tall
  }
  for (const lines of sections) {
    if (top) top += 20
    add(48, 'section', true)
    for (let i = 0; i < lines; i++) add(44, 'row', false)
  }
  return rows
}

/** How tall each column is that begins with one of those rows. */
export const talls = (rows: Row[], starts: number[]) =>
  starts.map((from, i) => tallOf(rows, from, starts[i + 1] ?? rows.length))
