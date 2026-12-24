import { undo, undoDepth, undoNoScroll } from 'prosemirror-history'
import { TextSelection, type Command } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { closeKeyboard } from '../../../../lib/keyboard'
import { leftPages } from '../fetchWriting'
import { countOf, type Marks } from '../rows'
import { clipboard } from './clipboard'
import { exchangeWith, type Told } from './exchange'
import { holdPen } from './holdPen'
import { type } from './keys'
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
  told: () => Told
}

export function openPage(
  paper: HTMLElement,
  { id, body, marks, by, mark, onChange, onSay, told }: Options,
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
      // On a phone that lies on its side there is room for little more than a row.
      scrollMargin: { top: 10, right: 0, bottom: 16, left: 0 },
      dispatchTransaction(tr) {
        const { state, transactions } = view.state.applyTransaction(tr)
        const isTheirs = tr.getMeta('addToHistory') === false
        if (isTheirs) holdPen(view, () => view.updateState(state))
        else view.updateState(state)
        leftPages.set(id, state)
        book.changed(transactions)
        say(!transactions.length && isTooMuch(tr, state))
      },
    },
  )
  const book = exchangeWith(view, onChange, told)
  const run = (command: Command) => command(view.state, view.dispatch, view)

  function say(isFull = false) {
    const { state } = view
    onSay({ ...marksHere(state), canUndo: undoDepth(state) > 0, isFull })
  }

  const showPen = () => view.dispatch(view.state.tr.scrollIntoView())

  book.received(body)
  view.dispatch(markNews(view.state.tr, marks, by, false))

  return {
    received: book.received,
    addLine() {
      const { tr } = view.state
      view.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)))
      view.focus()
      type(view, closeKeyboard())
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
      // Left bare it is torn out. Once it is put back, Undo would write it all again.
      if (!view.state.doc.textContent.trim()) leftPages.delete(id)
      view.destroy()
    },
  }
}
export type OpenPage = ReturnType<typeof openPage>
