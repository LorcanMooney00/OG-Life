import { isHistoryTransaction } from 'prosemirror-history'
import { Plugin, type EditorState, type Transaction } from 'prosemirror-state'
import { LONGEST } from '../../../../lib/notes/lines'
import { bodyIn } from './schema'

/** Whether this doesn't fit on the page. What someone else wrote always does. */
export function isTooMuch(tr: Transaction, { doc }: EditorState) {
  if (!tr.docChanged || tr.getMeta('addToHistory') === false) return false
  if (isHistoryTransaction(tr)) return false
  const length = bodyIn(tr.doc).length
  return length > LONGEST && length > bodyIn(doc).length
}

export const limit = new Plugin({
  filterTransaction: (tr, state) => !isTooMuch(tr, state),
})
