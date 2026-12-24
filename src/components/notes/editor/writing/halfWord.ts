import { Plugin } from 'prosemirror-state'

/** The text that the keyboard is in the middle of a word in. */
let text: Node | null = null

function follow() {
  text = getSelection()!.focusNode
}

/**
 * A phone's keyboard isn't told when the word it is in the middle of is drawn anew, as
 * happens after a pause, and would write its letters a second time. A new hint for its
 * Return key makes it start afresh.
 */
export const halfWord = new Plugin({
  props: {
    handleDOMEvents: {
      compositionupdate: follow,
      input: (_, e) => void ((e as InputEvent).isComposing && follow()),
      compositionend: () => void (text = null),
    },
  },
  view() {
    text = null
    return {
      update({ dom }) {
        if (!text || text.isConnected) return
        text = null
        dom.enterKeyHint = dom.enterKeyHint ? '' : 'enter'
      },
    }
  },
})
