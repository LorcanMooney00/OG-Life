import { Plugin, type Transaction } from 'prosemirror-state'
import type { Mapping } from 'prosemirror-transform'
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

function follow({ marked, gone, by }: News, mapping: Mapping): News {
  return {
    by,
    marked: marked.flatMap((pos) => {
      const now = mapping.mapResult(pos)
      return now.deletedAfter ? [] : [now.pos]
    }),
    gone: gone.map(({ line, pos }) => ({ line, pos: mapping.map(pos) })),
  }
}

/** What someone else did, marked on the page until it is opened the next time. */
export const news: Plugin<News> = new Plugin<News>({
  state: {
    init: () => none,
    apply(tr, was) {
      const now = tr.docChanged ? follow(was, tr.mapping) : was
      const change = tr.getMeta(news) as ((now: News) => News) | undefined
      return change ? change(now) : now
    },
  },
})

/** Marks the page as this change leaves it. `isMore` keeps the marks it has. */
export function markNews(
  tr: Transaction,
  { marked, gone }: Marks,
  by: string | undefined,
  isMore: boolean,
) {
  const starts = startsOf(tr.doc)
  return tr.setMeta(news, (now: News): News => {
    const kept = isMore ? now : none
    return {
      by,
      marked: [
        ...new Set([...kept.marked, ...marked.map((place) => starts[place])]),
      ],
      gone: [
        ...kept.gone,
        ...gone.map(({ line, before }) => ({ line, pos: starts[before] })),
      ],
    }
  })
}
