import { TextSelection, type Transaction } from 'prosemirror-state'
import { Mapping, Transform, type Step } from 'prosemirror-transform'
import type { EditorView } from 'prosemirror-view'
import { linesOf } from '../../../../lib/notes/lines'
import { merge } from '../../../../lib/notes/saving/merge'
import { marksBetween } from '../rows'
import { dropEmptied, emptiedLine } from './emptiedLine'
import { markNews } from './news'
import { bodyIn } from './schema'
import { stepsTo } from './steps'

/** How long to leave it until the next look whether a word is finished. */
const WORD = 200

/** What was known here before someone else changed it, if that can be told. */
export type Told = { was?: string; by?: string }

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
  view: Pick<EditorView, 'state' | 'composing' | 'dispatch' | 'hasFocus'>,
  send: (body: string) => void,
  told: () => Told,
) {
  let waiting: Step[] = []
  let later: ReturnType<typeof setTimeout> | undefined
  /** Sent, and not heard back yet. */
  let sent: string[] = []
  let heard: string | undefined

  function body() {
    const page = new Transform(view.state.doc)
    for (const step of waiting) page.maybeStep(step)
    dropEmptied(view.state, page)
    return bodyIn(page.doc)
  }
  let known = body()
  let here = bodyIn(view.state.doc)

  /** What it takes for the page to say this. */
  function stepsFrom(body: string) {
    const page = new Transform(view.state.doc)
    dropEmptied(view.state, page)
    const back = page.mapping.invert()
    return stepsTo(page.doc, body).map((step) => step.map(back)!)
  }

  /** What is waiting, now that the page was changed. */
  function follow(changes: readonly Transaction[]) {
    const change = new Mapping()
    for (const { mapping } of changes) change.appendMapping(mapping)
    const steps = waiting.map((step) => step.map(change))
    const fits = (step: Step | null, i: number): step is Step =>
      step !== null && taken(step) === taken(waiting[i])
    if (steps.every(fits)) return steps
    // The place for it is gone, or was written on. Then the words decide.
    return stepsFrom(merge(here, bodyIn(view.state.doc), known))
  }

  function letIn() {
    clearTimeout(later)
    if (!waiting.length) return
    if (view.composing) {
      later = setTimeout(letIn, WORD)
      return
    }
    const { doc, selection, tr } = view.state
    const { $anchor, $head, anchor, head } = selection
    const start = $head.before()
    for (const step of waiting)
      if (view.hasFocus() && step.getMap().mapResult(start).deletedAfter) {
        tr.delete(start + 1, $head.after() - 1)
        tr.setMeta(emptiedLine, start)
      } else tr.maybeStep(step)
    waiting = []
    const at = (pos: number) => tr.doc.resolve(tr.mapping.map(pos, -1))
    const isCut = tr.mapping.mapResult($anchor.before()).deletedAfter
    const pen = at(head)
    tr.setSelection(TextSelection.between(isCut ? pen : at(anchor), pen))
    // They write in bits. What is gone is not told of each, but of what was known.
    const { was, by } = told()
    const now = bodyIn(tr.doc)
    const { marked } = marksBetween(was === undefined ? now : bodyIn(doc), now)
    const { gone } = marksBetween(was ?? now, now)
    markNews(tr, { marked, gone }, by, linesOf((was ?? '') + '\n' + now))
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
    /** The book has this now. */
    received(now: string) {
      if (now === heard) return
      heard = now
      const echo = sent.lastIndexOf(now)
      if (echo >= 0) {
        sent = sent.slice(echo + 1)
        return
      }
      sent = []
      waiting = stepsFrom(now)
      known = body()
      letIn()
    },
    stop: () => clearTimeout(later),
  }
}
