import type { Node } from 'prosemirror-model'
import {
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from 'prosemirror-state'
import { hasWords, isTick, type Kind } from '../../../../lib/notes/lines'
import { isNamed } from '../../../../lib/notes/names'
import { lineOf, linesIn, nodeOf } from './schema'

/** What the bar can make of a line. */
export type Mark = 'open' | 'heading'

const has = (node: Node, mark: Mark) =>
  mark === 'open' ? isTick(lineOf(node)) : node.attrs.kind === mark

/** The first words of a page, which a box doesn't go in front of. */
const isTop = (node: Node, pos: number) =>
  !pos && hasWords(lineOf(node)) && !isTick(lineOf(node))

const isName = ({ doc }: EditorState) =>
  isTop(doc.firstChild!, 0) && isNamed(linesIn(doc).slice(0, -1))

/** What the line with the pen is, for the bar to show. */
export function marksHere(state: EditorState) {
  const { $from } = state.selection
  return {
    tick: has($from.parent, 'open'),
    heading:
      has($from.parent, 'heading') || (!$from.index(0) && isName(state)),
  }
}

/**
 * Makes the line that waits something else. It is not part of the page yet, so there
 * is nothing to undo.
 */
export function setWaiting(tr: Transaction, kind: Kind) {
  const last = tr.doc.lastChild!
  if (last.attrs.kind === kind) return tr
  const pos = tr.doc.content.size - last.nodeSize
  return tr.setNodeAttribute(pos, 'kind', kind).setMeta('addToHistory', false)
}

/** Makes the line with the pen something else. */
export const become =
  (kind: Kind): Command =>
  ({ doc, selection: { $from }, tr }, dispatch) => {
    dispatch?.(
      $from.index(0) === doc.childCount - 1
        ? setWaiting(tr, kind)
        : tr.setNodeAttribute($from.before(), 'kind', kind),
    )
    return true
  }

/** The first words stay as they are, and the box goes on a new line under them. */
const boxUnderTop: Command = ({ doc, tr }, dispatch) => {
  const under = doc.firstChild!.nodeSize
  if (doc.childCount > 2) tr.insert(under, nodeOf({ kind: 'open', text: '' }))
  else setWaiting(tr, 'open')
  tr.setSelection(TextSelection.create(tr.doc, under + 1))
  dispatch?.(tr.scrollIntoView())
  return true
}

/** Tick box or Heading in the bar, and off again. */
export const toggle =
  (mark: Mark): Command =>
  (state, dispatch) => {
    const { doc, selection, tr } = state
    const { $from, $to } = selection
    const top = doc.firstChild!
    if ($from.sameParent($to)) {
      const line = $from.parent
      if (!$from.index(0) && isTop(top, 0)) {
        if (mark === 'open') return boxUnderTop(state, dispatch)
        if (line.attrs.kind === 'plain' && isName(state)) return true
      }
      return become(has(line, mark) ? 'plain' : mark)(state, dispatch)
    }
    // Several lines at once, without the empty ones and the first words.
    const lines: { node: Node; pos: number }[] = []
    const end = $to.parentOffset ? $to.pos : $to.before()
    doc.nodesBetween($from.pos, end, (node, pos) => {
      if (hasWords(lineOf(node)) && !isTop(node, pos)) lines.push({ node, pos })
      return false
    })
    const isOn = lines.every(({ node }) => has(node, mark))
    for (const { node, pos } of lines)
      if (isOn || !has(node, mark))
        tr.setNodeAttribute(pos, 'kind', isOn ? 'plain' : mark)
    dispatch?.(tr)
    return true
  }

/** Ticks the box of the line at this place, or takes the tick out. */
export const tick =
  (pos: number): Command =>
  ({ doc, tr }, dispatch) => {
    const isTicked = doc.nodeAt(pos)!.attrs.kind === 'ticked'
    dispatch?.(tr.setNodeAttribute(pos, 'kind', isTicked ? 'open' : 'ticked'))
    return true
  }

export const untickAll: Command = ({ doc, tr }, dispatch) => {
  doc.forEach(({ attrs }, pos) => {
    if (attrs.kind === 'ticked') tr.setNodeAttribute(pos, 'kind', 'open')
  })
  dispatch?.(tr)
  return true
}
