import { deleteSelection } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { TextSelection, type Command } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { isTick } from '../../../../lib/notes/lines'
import { become, setWaiting } from './kinds'
import { lineOf, nodeOf, schema } from './schema'

export const enter: Command = (state, dispatch) => {
  const { doc, selection, tr } = state
  const { $from, $to, empty } = selection
  const line = lineOf($from.parent)
  if (empty && !line.text && line.kind !== 'plain')
    return become('plain')(state, dispatch)

  const kind = isTick(line) ? 'open' : 'plain'
  const isAtEnd = $to.parentOffset === $to.parent.content.size
  if (empty && line.text && !$from.parentOffset) {
    // An empty line above it. The pen stays with the words.
    tr.insert($from.before(), nodeOf({ kind, text: '' }))
  } else if (isAtEnd && $to.index(0) === doc.childCount - 2) {
    // The next line is there already.
    if (!empty) tr.deleteSelection()
    setWaiting(tr, kind)
    if (!empty) tr.setMeta('addToHistory', true)
    tr.setSelection(TextSelection.atEnd(tr.doc))
  } else if (empty && isAtEnd) {
    // Not split off, or Undo would take what someone else puts between the two.
    tr.insert($from.after(), nodeOf({ kind, text: '' }))
    tr.setSelection(TextSelection.create(tr.doc, $from.after() + 1))
  } else {
    if (!empty) tr.deleteSelection()
    tr.split(tr.selection.from, 1, [
      { type: schema.nodes.line, attrs: { kind } },
    ])
  }
  dispatch?.(tr.scrollIntoView())
  return true
}

/** Writes this as if it was typed here, letter by letter. */
export function type(
  view: Pick<EditorView, 'state' | 'dispatch'>,
  text: string,
) {
  text.split('\n').forEach((words, i) => {
    if (i) enter(view.state, view.dispatch)
    if (words) view.dispatch(view.state.tr.insertText(words))
  })
}

export const backspace: Command = (state, dispatch) => {
  const { doc, selection, tr } = state
  const { $from, empty } = selection
  if (!empty) return deleteSelection(state, dispatch)
  if ($from.parentOffset) return false
  if ($from.parent.attrs.kind !== 'plain')
    return become('plain')(state, dispatch)
  const place = $from.index(0)
  if (!place) return true
  const start = $from.before()
  // The line that waits stays where it is, and only the pen goes up.
  if (place === doc.childCount - 1 && doc.child(place - 1).content.size)
    tr.setSelection(TextSelection.create(doc, start - 1))
  else tr.join(start)
  dispatch?.(tr.scrollIntoView())
  return true
}

export const forwardDelete: Command = (state, dispatch) => {
  const { doc, selection, tr } = state
  const { $from, empty } = selection
  if (!empty) return deleteSelection(state, dispatch)
  if ($from.parentOffset < $from.parent.content.size) return false
  if ($from.index(0) >= doc.childCount - 2) return true
  // An empty line only goes, so that the next one keeps its box.
  if ($from.parent.content.size) tr.join($from.after())
  else tr.delete($from.before(), $from.after())
  dispatch?.(tr.scrollIntoView())
  return true
}

export const keys = keymap({
  Enter: enter,
  'Shift-Enter': enter,
  Backspace: backspace,
  'Shift-Backspace': backspace,
  'Alt-Backspace': backspace,
  'Mod-Backspace': backspace,
  Delete: forwardDelete,
  'Alt-Delete': forwardDelete,
  'Mod-Delete': forwardDelete,
  'Mod-z': undo,
  'Shift-Mod-z': redo,
  'Mod-y': redo,
})
