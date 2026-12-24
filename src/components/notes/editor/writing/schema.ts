import { Schema, type Node } from 'prosemirror-model'
import { bodyOf, type Line } from '../../../../lib/notes/lines'

/** A page is a row of lines of one sort, with what each is in `kind`. */
export const schema = new Schema({
  nodes: {
    doc: { content: 'line+' },
    line: {
      content: 'text*',
      attrs: { kind: { default: 'plain' } },
      selectable: false,
      // Phones make a copy of the line themselves on Return, and then it is read.
      parseDOM: [
        {
          tag: '.note-line',
          contentElement: '.note-words',
          getAttrs: ({ dataset }) => ({ kind: dataset.kind }),
        },
      ],
    },
    text: {},
  },
})

export const lineOf = (node: Node): Line => ({
  kind: node.attrs.kind,
  text: node.textContent,
})
export const linesIn = (doc: Node) => doc.children.map(lineOf)
/** What is kept of a page. */
export const bodyIn = (doc: Node) => bodyOf(linesIn(doc))

export const nodeOf = ({ kind, text }: Line) =>
  schema.node('line', { kind }, text ? schema.text(text) : undefined)
export const docOf = (lines: Line[]) =>
  schema.node('doc', null, lines.map(nodeOf))
