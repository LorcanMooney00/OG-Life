import { isHistoryTransaction } from 'prosemirror-history'
import type { Node } from 'prosemirror-model'
import { Plugin, TextSelection } from 'prosemirror-state'
import { waitingAfter } from '../rows'
import { linesIn, nodeOf } from './schema'

const listKind = (doc: Node) => waitingAfter(linesIn(doc).slice(0, -1)).kind

/**
 * An empty line always waits at the end of a page. It is a line like any other, so
 * nothing has to change places when someone starts to write on it. A page with
 * nothing on it has only that one.
 */
export const waitingLine = new Plugin({
  appendTransaction(changes, { doc: before }, { doc, selection, tr }) {
    if (!changes.some(({ docChanged }) => docChanged)) return null
    const last = doc.lastChild!
    const end = doc.content.size
    if (last.content.size)
      return tr.insert(end, nodeOf(waitingAfter(linesIn(doc))))

    // The line above it has been emptied, so that is the one that waits now. It goes as
    // a whole, as Undo brings back what goes, and what waits is not undone. Undo itself
    // leaves the page as it once was, and can't go on if that is changed.
    const penAt = selection.$head.index(0)
    const isEmptied =
      penAt === doc.childCount - 2 && !doc.child(penAt).content.size
    if (isEmptied && !changes.some(isHistoryTransaction)) {
      const above = selection.$head.before()
      tr.setNodeAttribute(end - 2, 'kind', doc.child(penAt).attrs.kind)
      tr.delete(above, above + 2)
      return tr.setSelection(TextSelection.create(tr.doc, above + 1))
    }

    // It is of the same list as the line above it, unless someone chose otherwise,
    // and it doesn't change under the pen because of what someone else does.
    const { kind } = last.attrs
    const isFollowing =
      kind === before.lastChild!.attrs.kind && kind === listKind(before)
    const isTheirs =
      penAt === doc.childCount - 1 &&
      changes.some((change) => change.getMeta('addToHistory') === false)
    if (!isFollowing || isTheirs || kind === listKind(doc)) return null
    return tr.setNodeAttribute(end - last.nodeSize, 'kind', listKind(doc))
  },
})
