import type { EditorView } from 'prosemirror-view'

/** What the page scrolls in. */
export const scrollerOf = ({ dom }: EditorView) =>
  dom.closest('[data-scrolls], .app-scroll')!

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
  scrollerOf(view).scrollTop += top() - was
}
