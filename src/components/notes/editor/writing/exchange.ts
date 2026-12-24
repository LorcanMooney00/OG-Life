import { TextSelection, type Transaction } from 'prosemirror-state'
import { Transform, type Step } from 'prosemirror-transform'
import type { EditorView } from 'prosemirror-view'
import { marksBetween } from '../rows'
import { markNews } from './news'
import { bodyIn } from './schema'
import { stepsTo } from './steps'

/** How long to leave it until the next look whether a word is finished. */
const WORD = 200

/**
 * Keeps the open page and the book the same, both ways. What comes in while a word is
 * being composed has to wait, as a phone's keyboard loses its place when the page
 * changes under it. What goes out has it already, or it would be undone in the book.
 */
export function exchangeWith(
  view: Pick<EditorView, 'state' | 'composing' | 'dispatch'>,
  send: (body: string) => void,
) {
  let waiting: Step[] = []
  let from: string | undefined
  let later: ReturnType<typeof setTimeout> | undefined
  /** Sent, and not heard back yet. */
  let sent: string[] = []
  let heard: string | undefined

  function body() {
    const page = new Transform(view.state.doc)
    for (const step of waiting) page.maybeStep(step)
    return bodyIn(page.doc)
  }
  let known = body()

  function letIn() {
    clearTimeout(later)
    if (!waiting.length) return
    if (view.composing) {
      later = setTimeout(letIn, WORD)
      return
    }
    const { doc, selection, tr } = view.state
    for (const step of waiting) tr.maybeStep(step)
    waiting = []
    const at = (pos: number) => tr.doc.resolve(tr.mapping.map(pos, -1))
    const { anchor, head } = selection
    tr.setSelection(TextSelection.between(at(anchor), at(head)))
    if (from !== undefined)
      markNews(tr, marksBetween(bodyIn(doc), bodyIn(tr.doc)), from, true)
    view.dispatch(tr.setMeta('addToHistory', false))
  }

  return {
    /** The page was changed, here or by `letIn`. */
    changed(changes: readonly Transaction[]) {
      for (const { mapping } of changes)
        waiting = waiting.flatMap((step) => step.map(mapping) ?? [])
      const now = body()
      if (now === known) return
      known = now
      sent = [...sent.slice(-50), now]
      send(now)
    },
    /** The book has this now. `by` is who else changed it, if that can be told. */
    received(now: string, by: string | undefined) {
      if (now === heard) return
      heard = now
      const echo = sent.lastIndexOf(now)
      if (echo >= 0) {
        sent = sent.slice(echo + 1)
        return
      }
      sent = []
      from = by
      waiting = stepsTo(view.state.doc, now)
      known = body()
      letIn()
    },
    stop: () => clearTimeout(later),
  }
}
