import { isHistoryTransaction } from 'prosemirror-history'
import { Plugin } from 'prosemirror-state'
import { bodyIn } from './schema'

/** The book keeps this many letters of a page. */
const ROOM = 20_000

/** Nothing more goes on a page that is full. What someone else wrote always does. */
export const limit = new Plugin({
  filterTransaction(tr, { doc }) {
    if (!tr.docChanged || tr.getMeta('addToHistory') === false) return true
    if (isHistoryTransaction(tr)) return true
    const length = bodyIn(tr.doc).length
    return length <= ROOM || length <= bodyIn(doc).length
  },
})
