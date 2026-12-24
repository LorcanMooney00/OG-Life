import { TextSelection, type Transaction } from 'prosemirror-state'
import { Mapping, Transform, type Step } from 'prosemirror-transform'
import type { EditorView } from 'prosemirror-view'
import { merge } from '../../../../lib/notes/merge'
import { marksBetween } from '../rows'
import { markNews } from './news'
import { bodyIn } from './schema'
import { stepsTo } from './steps'

/** How long to leave it until the next look whether a word is finished. */
const WORD = 200

/** How much of the page a step takes away. */
function taken(step: Step) {
  let size = 0
  step.getMap().forEach((from, to) => void (size += to - from))
  return size
}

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
  let here = bodyIn(view.state.doc)

  /** What is waiting, now that the page was changed. */
  function follow(changes: readonly Transaction[]) {
    const change = new Mapping()
    for (const { mapping } of changes) change.appendMapping(mapping)
    const steps = waiting.map((step) => step.map(change))
    const fits = (step: Step | null, i: number): step is Step =>
      step !== null && taken(step) === taken(waiting[i])
    if (steps.every(fits)) return steps
    // The place for it is gone, or was written on. Then the words decide.
    const { doc } = view.state
    return stepsTo(doc, merge(here, bodyIn(doc), known))
  }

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
    changed(changes: readonly Transaction[]) {
      waiting = follow(changes)
      here = bodyIn(view.state.doc)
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
