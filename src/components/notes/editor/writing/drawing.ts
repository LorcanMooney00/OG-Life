import { Plugin, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { rowsOf } from '../rows'
import { drawGone } from './lineView'
import { news, startsOf } from './news'
import { linesIn } from './schema'

function decorate(state: EditorState) {
  const { doc, selection } = state
  const { marked, gone, by } = news.getState(state)!
  const starts = startsOf(doc)
  const rows = rowsOf(
    linesIn(doc),
    {
      by,
      marked: marked.map((pos) => starts.indexOf(pos)),
      gone: gone.map(({ line, pos }) => ({
        line,
        before: starts.indexOf(pos),
      })),
    },
    selection.$head.index(0) === doc.childCount - 1,
  )
  return rows.flatMap((row) => {
    const { line, place, look } = row
    const [from, to] = [starts[place], starts[place + 1]]
    if (row.gone)
      return Decoration.widget(from, () => drawGone(row), {
        side: -1,
        key: JSON.stringify(row),
        ignoreSelection: true,
      })
    const drawn = [Decoration.node(from, to, look as Record<string, string>)]
    if (line.kind === 'ticked')
      drawn.push(Decoration.inline(from + 1, to - 1, { class: 'struck' }))
    return drawn
  })
}

/** What is drawn around the words of a page. */
export const drawing = new Plugin({
  props: {
    decorations: (state) => DecorationSet.create(state.doc, decorate(state)),
  },
})
