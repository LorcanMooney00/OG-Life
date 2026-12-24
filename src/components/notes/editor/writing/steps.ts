import type { Node } from 'prosemirror-model'
import { Transform, type Step } from 'prosemirror-transform'
import { pair } from '../../../../lib/notes/changes'
import { linesOf, type Line } from '../../../../lib/notes/lines'
import { written } from '../rows'
import { startsOf } from './news'
import { linesIn, nodeOf, schema } from './schema'

/** Changes no more of a line than its letters that differ. */
function rewrite(tr: Transform, pos: number, was: Line, now: Line) {
  if (was.kind !== now.kind) tr.setNodeAttribute(pos, 'kind', now.kind)
  if (was.text === now.text) return
  const shorter = Math.min(was.text.length, now.text.length)
  let start = 0
  while (start < shorter && was.text[start] === now.text[start]) start++
  let end = 0
  while (
    end < shorter - start &&
    was.text.at(-1 - end) === now.text.at(-1 - end)
  )
    end++
  const words = now.text.slice(start, now.text.length - end)
  const from = pos + 1 + start
  const to = pos + 1 + was.text.length - end
  tr.replaceWith(from, to, words ? schema.text(words) : [])
}

/**
 * What it takes for a page to say `body`, line by line. The steps go from the last
 * line to the first, so each fits the page as it is now, without those before it.
 */
export function stepsTo(doc: Node, body: string): Step[] {
  const tr = new Transform(doc)
  const starts = startsOf(doc)
  const was = written(linesIn(doc))
  const now = written(linesOf(body))
  const places = pair(was, now)
  const add = (pos: number, lines: Line[]) => {
    if (lines.length) tr.insert(pos, lines.map(nodeOf))
  }
  let next = now.length
  for (let i = was.length - 1; i >= 0; i--) {
    const place = places[i]
    if (place < 0) {
      tr.delete(starts[i], starts[i + 1])
      continue
    }
    add(starts[i + 1], now.slice(place + 1, next))
    rewrite(tr, starts[i], was[i], now[place])
    next = place
  }
  add(0, now.slice(0, next))
  return tr.steps
}
