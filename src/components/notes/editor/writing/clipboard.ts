import { Fragment, Slice } from 'prosemirror-model'
import { TextSelection, type EditorState } from 'prosemirror-state'
import type { EditorProps, EditorView } from 'prosemirror-view'
import {
  bodyOf,
  hasWords,
  isTick,
  linesOf,
  type Line,
} from '../../../../lib/notes/lines'
import { written } from '../rows'
import { lineOf, nodeOf } from './schema'

/** A box as other apps write it: "[ ] milk", "- [x] milk", "- ☐ milk". */
const box = /^(?:[-*•] )?(?:\[([ x]?)\]|([☐☑])) +(.*)$/i
const bullet = /^[-*•] /

/** Words from anywhere, one line each. What stands for a box becomes one. */
export function readPasted(text: string): Line[] {
  const lines = linesOf(text.replace(/\r\n?/g, '\n')).map((line, i): Line => {
    const words = line.text.replace(/\s+/g, ' ')
    const [, mark, drawn, rest] =
      (line.kind === 'plain' && box.exec(words.trim())) || []
    // The first may go on after other words, and needs the space it came with.
    if (rest === undefined) return { ...line, text: i ? words.trim() : words }
    const isTicked = drawn === '☑' || mark?.toLowerCase() === 'x'
    return { kind: isTicked ? 'ticked' : 'open', text: rest }
  })
  return written(lines)
}

/** Puts words from anywhere in at the pen. Several lines in a list are of the list. */
export function paste(state: EditorState, text: string) {
  const { tr } = state
  if (!state.selection.empty) tr.deleteSelection()
  const { $from } = tr.selection
  const here = lineOf($from.parent)
  const [first, ...more] = readPasted(text)
  if (!first) return tr
  if (!here.text) {
    first.text = first.text.trimStart()
    if (first.kind !== 'plain')
      tr.setNodeAttribute($from.before(), 'kind', first.kind)
  }

  const isList = isTick(here)
  const fit = (line: Line): Line =>
    isList && line.kind === 'plain'
      ? { kind: 'open', text: line.text.replace(bullet, '') }
      : line
  const lines = more.length
    ? [fit(first), ...more.filter((l) => !isList || hasWords(l)).map(fit)]
    : [first]
  // Open at both ends: the first goes on after the words before the pen, and the
  // words after the pen go on after the last.
  const slice = new Slice(Fragment.from(lines.map(nodeOf)), 1, 1)
  return tr.replace($from.pos, $from.pos, slice)
}

/** What is selected, the way it is kept. Part of one line is only words. */
export function copied({ doc, selection }: EditorState) {
  const { $from, $to, from, to } = selection
  if ($from.sameParent($to)) return doc.textBetween(from, to)
  const lines: Line[] = []
  doc.nodesBetween(from, to, (node, pos) => {
    const start = Math.max(0, from - pos - 1)
    const text = node.textContent.slice(start, to - pos - 1)
    lines.push({ kind: start ? 'plain' : lineOf(node).kind, text })
    return false
  })
  return bodyOf(lines)
}

function copy({ state }: EditorView, e: ClipboardEvent) {
  if (state.selection.empty || !e.clipboardData) return false
  e.clipboardData.setData('text/plain', copied(state))
  e.preventDefault()
  return true
}

function putIn(view: EditorView, data: DataTransfer | null) {
  // An iPhone can have a copied link in this form only.
  const text = data?.getData('text/plain') || data?.getData('text/uri-list')
  if (text) view.dispatch(paste(view.state, text).scrollIntoView())
}

/** Only words come in and go out. Pictures and the looks of other apps don't. */
export const clipboard: EditorProps = {
  handleDOMEvents: {
    copy,
    cut(view, e) {
      if (!copy(view, e)) return false
      view.dispatch(view.state.tr.deleteSelection().scrollIntoView())
      return true
    },
    // Words are cut and pasted here, and not dragged about.
    dragstart(_, e) {
      e.preventDefault()
      return true
    },
  },
  handlePaste(view, e) {
    putIn(view, e.clipboardData)
    return true
  },
  handleDrop(view, e) {
    const at = view.posAtCoords({ left: e.clientX, top: e.clientY })
    if (at) {
      const { doc, tr } = view.state
      view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(at.pos))))
      putIn(view, e.dataTransfer)
    }
    return true
  },
}
