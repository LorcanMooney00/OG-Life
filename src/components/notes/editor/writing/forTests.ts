import {
  TextSelection,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import { linesOf } from '../../../../lib/notes/lines'
import { newPage } from './pageState'
import { docOf, linesIn } from './schema'

/** What each kind of line starts with here, also when it is empty. */
const marks = { plain: '', heading: '# ', open: '☐ ', ticked: '☑ ' }

/**
 * A page with the pen where "|" is, or with everything between two of them selected.
 * All of its lines are given, with the one that waits at the end.
 */
export function pageWith(...lines: string[]): EditorState {
  const pens: number[] = []
  let pos = 0
  const parsed = linesOf(lines.join('\n')).map(({ kind, text }) => {
    const [first, ...more] = text.split('|')
    const at = pos + 1 + first.length
    if (more.length) pens.push(at)
    if (more.length > 1) pens.push(at + more[0].length)
    const words = text.replaceAll('|', '')
    pos += words.length + 2
    return { kind, text: words }
  })
  const blank = newPage('')
  const { tr } = blank
  tr.replaceWith(0, blank.doc.content.size, docOf(parsed).content)
  const [from = 1, to = from] = pens
  tr.setSelection(TextSelection.create(tr.doc, from, to))
  return blank.apply(tr.setMeta('addToHistory', false))
}

/** The same the other way round. */
export function seen({ doc, selection: { $from, $to, empty } }: EditorState) {
  return linesIn(doc).map(({ kind, text }, place) => {
    let shown = text
    for (const pen of empty ? [$from] : [$to, $from]) {
      const at = pen.parentOffset
      if (place === pen.index(0))
        shown = shown.slice(0, at) + '|' + shown.slice(at)
    }
    return marks[kind] + shown
  })
}

export function after(state: EditorState, ...commands: Command[]) {
  for (const command of commands)
    command(state, (tr) => {
      state = state.apply(tr)
    })
  return state
}

export const typing =
  (words: string): Command =>
  ({ tr }, dispatch) => {
    dispatch?.(tr.insertText(words))
    return true
  }
