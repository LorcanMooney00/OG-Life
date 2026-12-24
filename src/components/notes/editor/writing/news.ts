import { Plugin, type Transaction } from 'prosemirror-state'
import type { Node } from 'prosemirror-model'
import type { Line } from '../../../../lib/notes/lines'
import type { Marks } from '../rows'

type News = {
  /** Where the lines start that are new or were changed. */
  marked: number[]
  gone: { line: Line; pos: number }[]
  by?: string
}
const none: News = { marked: [], gone: [] }

/** Where each line starts, and where the last one ends. */
export function startsOf(doc: Node) {
  const starts = [0]
  doc.forEach((line, pos) => starts.push(pos + line.nodeSize))
  return starts
}

function follow({ marked, gone, by }: News, { mapping, doc }: Transaction) {
  return {
    by,
    marked: marked.flatMap((was) => {
      const { pos, deletedAfter } = mapping.mapResult(was)
      return deletedAfter || !doc.nodeAt(pos)!.content.size ? [] : [pos]
    }),
    gone: gone.map(({ line, pos }) => ({ line, pos: mapping.map(pos, -1) })),
  }
}

/** What someone else did, marked on the page until it is opened the next time. */
export const news: Plugin<News> = new Plugin<News>({
  state: {
    init: () => none,
    apply(tr, was) {
      const now = tr.docChanged ? follow(was, tr) : was
      const change = tr.getMeta(news) as ((now: News) => News) | undefined
      return change ? change(now) : now
    },
  },
})

/**
 * Marks the page as this change leaves it. With the lines that it is `about`, the marks
 * from before stay too: also of a line that was crossed out and is not among them, as
 * that has been read since.
 */
export function markNews(
  tr: Transaction,
  { marked, gone }: Marks,
  by?: string,
  about?: Line[],
) {
  const starts = startsOf(tr.doc)
  return tr.setMeta(news, (now: News): News => {
    const kept = about ? now : none
    const isIn = (lines: Line[], { line }: { line: Line }) =>
      lines.some(({ text }) => text === line.text)
    return {
      by: by ?? kept.by,
      marked: [
        ...new Set([...kept.marked, ...marked.map((place) => starts[place])]),
      ],
      gone: [
        ...kept.gone.filter((one) => !isIn(about!, one)),
        // One that is crossed out already stays where it stands.
        ...gone.map(({ line, before }) => {
          const was = kept.gone.find((one) => isIn([line], one))
          return was ?? { line, pos: starts[before] }
        }),
      ],
    }
  })
}
