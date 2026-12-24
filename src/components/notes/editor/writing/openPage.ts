import { undo, undoDepth, undoNoScroll } from 'prosemirror-history'
import { TextSelection, type Command } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { takeKeyboard } from '../../../../lib/keyboard'
import { leftPages } from '../fetchWriting'
import { countOf, type Marks } from '../rows'
import { clipboard, paste } from './clipboard'
import { exchangeWith } from './exchange'
import { marksHere, toggle, untickAll, type Mark } from './kinds'
import { isTooMuch } from './limit'
import { lineView } from './lineView'
import { markNews } from './news'
import { asLeft, newPage } from './pageState'
import { linesIn } from './schema'

/** What the bar has to know. */
export type Said = {
  tick: boolean
  heading: boolean
  canUndo: boolean
  /** Something was just kept out, as the page is full. */
  isFull: boolean
}

type Options = {
  id: string
  body: string
  marks: Marks
  by?: string
  /** Drawn in every box. */
  mark: Element
  onChange: (body: string) => void
  onSay: (said: Said) => void
}

/** Makes `paper` a page to write on. */
export function openPage(
  paper: HTMLElement,
  { id, body, marks, by, mark, onChange, onSay }: Options,
) {
  const left = leftPages.get(id)
  const view: EditorView = new EditorView(
    { mount: paper },
    {
      ...clipboard,
      state: left ? asLeft(left) : newPage(body),
      attributes: ({ doc }) => ({
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': ['Page to write on', countOf(linesIn(doc)) ?? []]
          .flat()
          .join(', '),
        autocapitalize: 'sentences',
        autocorrect: 'on',
        spellcheck: 'false',
      }),
      nodeViews: { line: lineView(mark) },
      scrollMargin: { top: 44, right: 0, bottom: 24, left: 0 },
      dispatchTransaction(tr) {
        const { state, transactions } = view.state.applyTransaction(tr)
        view.updateState(state)
        leftPages.set(id, state)
        book.changed(transactions)
        say(!transactions.length && isTooMuch(tr, state))
      },
    },
  )
  const book = exchangeWith(view, onChange)
  const run = (command: Command) => command(view.state, view.dispatch, view)

  function say(isFull = false) {
    const { state } = view
    onSay({ ...marksHere(state), canUndo: undoDepth(state) > 0, isFull })
  }

  /** Brings the line with the pen into view. */
  const showPen = () => view.dispatch(view.state.tr.scrollIntoView())

  book.received(body, undefined)
  view.dispatch(markNews(view.state.tr, marks, by, false))

  return {
    received: book.received,
    /** Puts the pen on the line that waits. */
    addLine() {
      const { tr } = view.state
      view.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)))
      const typed = takeKeyboard(() => view.focus())
      if (typed) view.dispatch(paste(view.state, typed))
      showPen()
    },
    undo: () => run(view.hasFocus() ? undo : undoNoScroll),
    untickAll: () => run(untickAll),
    toggle(kind: Mark) {
      run(toggle(kind))
      view.focus()
    },
    showPen,
    close() {
      book.stop()
      view.destroy()
    },
  }
}
export type OpenPage = ReturnType<typeof openPage>
