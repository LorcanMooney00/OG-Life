import type { Node } from 'prosemirror-model'
import type { NodeViewConstructor } from 'prosemirror-view'
import { isTick, type Line } from '../../../../lib/notes/lines'
import { haptic } from '../../../../lib/haptics'
import type { Row } from '../rows'
import { tick } from './kinds'
import { lineOf } from './schema'

function drawLine({ kind }: Line) {
  const dom = document.createElement('div')
  dom.className = 'note-line'
  dom.dataset.kind = kind
  const words = dom.appendChild(document.createElement('p'))
  words.className = 'note-words'
  return { dom, words }
}

/** Its box is a button beside the words, which phones and readers know how to press. */
function drawBox(mark: Element) {
  const box = document.createElement('button')
  box.type = 'button'
  box.className = 'note-box'
  box.contentEditable = 'false'
  box.setAttribute('role', 'checkbox')
  box.append(mark.cloneNode(true))
  // Or the pen would go to the page, and a phone would open its keyboard.
  box.onmousedown = (e) => e.preventDefault()
  return box
}

/** A line of the page, with a copy of `mark` for its box. */
export const lineView =
  (mark: Element): NodeViewConstructor =>
  (node, view, getPos) => {
    let line = lineOf(node)
    const { dom, words } = drawLine(line)
    const box = drawBox(mark)
    box.onclick = () => {
      const pos = getPos()
      if (pos === undefined) return
      haptic(line.kind === 'ticked' ? 'light' : 'success')
      tick(pos)(view.state, view.dispatch)
    }
    function show(now: Line) {
      // Only a line that is ticked here and now is seen to be struck through.
      dom.toggleAttribute(
        'data-now',
        now.kind === 'ticked' && line.kind === 'open',
      )
      line = now
      dom.dataset.kind = line.kind
      if (!isTick(line)) return box.remove()
      if (!box.isConnected) dom.prepend(box)
      box.disabled = !line.text
      box.setAttribute('aria-checked', String(line.kind === 'ticked'))
      box.setAttribute('aria-label', line.text)
    }
    show(line)
    return {
      dom,
      contentDOM: words,
      update(next: Node) {
        if (next.type !== node.type) return false
        show(lineOf(next))
        return true
      },
      stopEvent: ({ target }) => box.contains(target as Element),
    }
  }

/** A line that someone rubbed out, crossed out where it stood. */
export function drawGone({ line, look }: Row) {
  const { dom, words } = drawLine(line)
  dom.dataset.gone = 'true'
  dom.setAttribute('role', 'note')
  dom.setAttribute(
    'aria-label',
    `${look['data-by'] ?? ''} crossed out: ${line.text}`.trim(),
  )
  const struck = words.appendChild(document.createElement('span'))
  struck.className = 'struck'
  struck.textContent = line.text
  for (const [name, value] of Object.entries(look))
    dom.setAttribute(name, value)
  return dom
}
