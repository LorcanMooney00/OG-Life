/**
 * A page of the Notes book is kept as plain text, one line each, so that every copy
 * of the app can show it. A mark at the start says what a line is: "☐ milk" is to
 * be ticked, "☑ milk" has been, and "# For Mam" is a heading.
 */
export type Kind = 'plain' | 'heading' | 'open' | 'ticked'
export type Line = { kind: Kind; text: string }

/** The book keeps this many letters of a page. */
export const LONGEST = 20_000

const kinds: Record<string, Kind> = {
  '#': 'heading',
  '☐': 'open',
  '☑': 'ticked',
}
const marks: Record<Kind, string> = {
  plain: '',
  heading: '# ',
  open: '☐ ',
  ticked: '☑ ',
}

export function linesOf(body: string): Line[] {
  return body.split('\n').map((line) => {
    const mark = /^[#☐☑](?= |$)/.exec(line)?.[0]
    return mark
      ? { kind: kinds[mark], text: line.slice(2) }
      : // Words that only look like a mark are kept with a backslash before them.
        { kind: 'plain', text: line.replace(/^\\(?=\\*[#☐☑](?: |$))/, '') }
  })
}

/** Without the empty lines at its end, which are not part of the page. */
export function bodyOf(lines: Line[]): string {
  const end = lines.findLastIndex(({ text }) => text.trim()) + 1
  return lines
    .slice(0, end)
    .map(({ kind, text }) =>
      kind === 'plain'
        ? text.replace(/^(?=\\*[#☐☑](?: |$))/, '\\')
        : marks[kind] + text,
    )
    .join('\n')
}

export const hasWords = ({ text }: Line) => text.trim() !== ''
export const isTick = ({ kind }: Line) => kind === 'open' || kind === 'ticked'

/** The boxes that count, which are those with words beside them. */
export const ticksIn = (lines: Line[]) =>
  lines.filter((line) => isTick(line) && hasWords(line))

/** What is written, whatever has been ticked. */
export const wordsIn = (body: string) =>
  linesOf(body)
    .filter(hasWords)
    .map(({ text }) => text.trim())
    .join('\n')
