import { Plugin, type EditorState } from 'prosemirror-state'
import type { Transform } from 'prosemirror-transform'

const none = -1

/**
 * Someone else rubbed out the line with the pen on it. It stays, without its words, or
 * the next letters would land on the line below. It is only here until something is
 * written on it, and goes when the pen does.
 */
export const emptiedLine: Plugin<number> = new Plugin<number>({
  state: {
    init: () => none,
    apply(tr, was) {
      const place: number = tr.getMeta(emptiedLine) ?? was
      const { pos, deletedAfter } = tr.mapping.mapResult(place)
      return deletedAfter ? none : pos
    },
  },
  appendTransaction(_changes, _before, state) {
    const { selection, tr } = state
    if (selection.$head.before() === emptiedLine.getState(state)) return null
    dropEmptied(state, tr)
    return tr.docChanged ? tr.setMeta('addToHistory', false) : null
  },
})

/** Takes it off a page that was made from `state`, if there is nothing on it. */
export function dropEmptied(state: EditorState, page: Transform) {
  const was = emptiedLine.getState(state)!
  const { pos, deletedAfter } = page.mapping.mapResult(was)
  if (pos === none || deletedAfter) return
  const end = pos + page.doc.nodeAt(pos)!.nodeSize
  const isLast = end === page.doc.content.size
  if (end === pos + 2 && !isLast) page.delete(pos, end)
}
