import type { Node } from 'prosemirror-model'
import { Plugin } from 'prosemirror-state'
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

    // The line above it has been emptied, so that is the one that waits now.
    const penAt = selection.$head.index(0)
    if (penAt === doc.childCount - 2 && !doc.child(penAt).content.size)
      return tr.delete(end - last.nodeSize, end)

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
