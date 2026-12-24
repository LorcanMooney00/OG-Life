import { DOMParser, type ParseOptions } from 'prosemirror-model'
import { schema } from './schema'

/** A line in which the browser has made another one. */
const SPLIT = '.note-line:has(> .note-words + .note-words)'

function ruleOf(dom: Node) {
  if (!(dom instanceof HTMLElement)) return
  if (dom.matches(SPLIT)) return { skip: true }
  if (!dom.matches(SPLIT + ' > .note-words')) return
  const { kind } = dom.parentElement!.dataset
  const isNew = dom.matches('.note-words + .note-words')
  const next = kind === 'open' || kind === 'ticked' ? 'open' : 'plain'
  return { node: 'line', attrs: { kind: isNew ? next : kind } }
}

/** With what the editor knows of the lines that it has drawn itself. */
type Options = ParseOptions & { ruleFromNode?: (dom: Node) => object | null }

/**
 * Reads what a browser has changed by itself. Without a Return key, as for someone who
 * dictates, it makes a new line within the one that is there, and all that comes after
 * the first would be lost.
 */
class OwnLines extends DOMParser {
  parse(dom: Node, options: Options = {}) {
    const known = options.ruleFromNode
    const ruleFromNode = (dom: Node) => ruleOf(dom) ?? known?.(dom) ?? null
    return super.parse(dom, { ...options, ruleFromNode } as ParseOptions)
  }
}
const { rules } = DOMParser.fromSchema(schema)
export const ownLines = new OwnLines(schema, rules)
