import type { EditorView } from 'prosemirror-view'

/**
 * Keeps the line with the pen where it is on the screen while the page around it is
 * drawn anew, or it would slide behind the keyboard when something comes in above it.
 */
export function holdPen(view: EditorView, draw: () => void) {
  if (!view.hasFocus()) return draw()
  const top = () => {
    const line = view.nodeDOM(view.state.selection.$head.before()) as Element
    return line.getBoundingClientRect().top
  }
  const was = top()
  draw()
  view.dom.closest('[data-scrolls], .app-scroll')!.scrollTop += top() - was
}
