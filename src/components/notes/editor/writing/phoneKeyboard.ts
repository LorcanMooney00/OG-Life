import { Plugin } from 'prosemirror-state'
import { paste } from './clipboard'
import { backspace, enter } from './keys'
import { ownLines } from './ownLines'

/** What a keyboard that reads the page takes a box for. */
const box = /\n+\ufffc\n*/g

/** Backspace has just been dealt with here, and the phone is still at it. */
let isDone = false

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
          if (backspace(view.state, view.dispatch)) {
            e.preventDefault()
            isDone = true
            setTimeout(() => (isDone = false))
          }
          return true
        }
        // This is new, and on a busy phone it comes before that timer. What the phone did
        // until now is read first.
        queueMicrotask(() => (isDone = false))
        if (inputType === 'insertText' && data?.includes('\n')) {
          e.preventDefault()
          const text = data.replace(box, '\n☐ ')
          queueMicrotask(() => {
            if (!text.trim()) enter(view.state, view.dispatch)
            else view.dispatch(paste(view.state, text).scrollIntoView())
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
        })
      },
    },
  },
})
