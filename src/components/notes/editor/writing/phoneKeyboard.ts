import { Plugin, TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { empty, handIn } from './handedIn'
import { backspace, enter } from './keys'
import { ownLines } from './ownLines'

/** Backspace has just been dealt with here, and the phone is still at it. */
let isDone = false

/**
 * When Shift is pressed over several lines, Android puts the pen behind them, then
 * selects them again and takes them away, or puts others there, in the same breath. Only
 * the page has that yet.
 */
function selectLines(view: EditorView) {
  const { selection, doc, tr } = view.state
  if (!selection.empty) return
  const range = getSelection()!.getRangeAt(0)
  const from = view.posAtDOM(range.startContainer, range.startOffset)
  const to = view.posAtDOM(range.endContainer, range.endOffset)
  const lines = TextSelection.between(doc.resolve(from), doc.resolve(to))
  // Backspace at the start of a line selects as well, but only the end of the one above.
  if (lines.$from.sameParent(lines.$to) || !doc.textBetween(from, to)) return
  view.dispatch(tr.setSelection(lines))
}

/**
 * What a phone's keyboard asks for without a key. At the start of a line, Android takes
 * something away and moves the pen even when it is told not to: that is turned away, and
 * the pen put back. A browser that makes new lines by itself loses the words after them,
 * so that is done here as well.
 */
export const phoneKeyboard = new Plugin({
  filterTransaction: (tr) =>
    !isDone ||
    !(tr.docChanged || tr.selectionSet) ||
    tr.getMeta('addToHistory') === false,
  props: {
    domParser: ownLines,
    // Over several lines ProseMirror stops a Return, which on Android it has left to the
    // browser. An iPhone's it makes itself, a moment later.
    handleKeyPress({ state, dispatch }, { key }) {
      const { $from, $to } = state.selection
      if (key !== 'Enter' || $from.sameParent($to)) return
      return /Android/.test(navigator.userAgent) && enter(state, dispatch)
    },
    handleDOMEvents: {
      beforeinput(view, e) {
        const { inputType, data } = e
        if (/^delete.*Backward$/.test(inputType) && !view.composing) {
          isDone = false
          selectLines(view)
          if (!view.state.selection.empty) empty(view)
          else if (!backspace(view.state, view.dispatch)) return true
          e.preventDefault()
          isDone = true
          setTimeout(() => (isDone = false))
          return true
        }
        // This is new, and on a busy phone it comes before that timer. What the phone did
        // until now is read first.
        queueMicrotask(() => (isDone = false))
        if (inputType === 'insertText' && data?.includes('\n')) {
          e.preventDefault()
          queueMicrotask(() => {
            selectLines(view)
            handIn(view, data)
          })
          return true
        }
        // That is the same here, and then it is read like any other.
        if (inputType === 'insertLineBreak') {
          e.preventDefault()
          document.execCommand('insertParagraph')
          return true
        }
      },
      input(view) {
        if (!isDone) return
        queueMicrotask(() => {
          isDone = false
          view.focus()
          // The phone would write the next letter as the words looked that it took away,
          // in an element of its own, and its keyboard then writes the word before it a
          // second time. It forgets that when the pen is put somewhere, even where it is.
          const pen = getSelection()!
          pen.collapse(pen.focusNode, pen.focusOffset)
        })
      },
    },
  },
})
