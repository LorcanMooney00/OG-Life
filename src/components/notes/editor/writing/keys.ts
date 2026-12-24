import { deleteSelection } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { Plugin, TextSelection, type Command } from 'prosemirror-state'
import { isTick } from '../../../../lib/notes/lines'
import { become, setWaiting } from './kinds'
import { lineOf, nodeOf, schema } from './schema'

/** After a box comes the next box, and after a heading plain words. */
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
  } else {
    if (!empty) tr.deleteSelection()
    tr.split(tr.selection.from, 1, [
      { type: schema.nodes.line, attrs: { kind } },
    ])
  }
  dispatch?.(tr.scrollIntoView())
  return true
}

/** At the start of a line, the box or the heading goes before the line does. */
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

/** At the end of a line, the next one comes up to it. */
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

/** Backspace has just been dealt with at the start of a line. */
let isDone = false

/**
 * An Android keyboard sends no key for Backspace. Inside a line it can delete by itself.
 * At the start of one it does so even when it is told not to, and that is turned away.
 */
export const backspaceWithoutKey = new Plugin({
  filterTransaction: (tr) =>
    !isDone || !tr.docChanged || tr.getMeta('addToHistory') === false,
  props: {
    handleDOMEvents: {
      beforeinput(view, e) {
        if (!/^delete.*Backward$/.test(e.inputType) || view.composing) return
        if (backspace(view.state, view.dispatch)) {
          e.preventDefault()
          isDone = true
          setTimeout(() => (isDone = false))
        }
        return true
      },
    },
  },
})
