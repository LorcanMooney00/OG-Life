import { deleteSelection } from 'prosemirror-commands'
import { closeHistory, undoNoScroll } from 'prosemirror-history'
import {
  TextSelection,
  type EditorState,
  type Transaction,
} from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { hasWords } from '../../../../lib/notes/lines'
import { paste, readPasted } from './clipboard'
import { scrollerOf } from './holdPen'
import { enter } from './keys'
import { news } from './news'

/** What a keyboard that reads the page takes a box for. */
const box = /\n+\ufffc\n*/g
/** Sooner than anyone can ask for something else, also on a slow phone. */
const AT_ONCE = 500

/**
 * Writes each line into the selected one that it was made from, so that none loses its
 * box or its tick, and empty lines stay where they are. Nothing if that can't be told.
 */
function intoLines(state: EditorState, text: string): Transaction | undefined {
  const { doc, selection, tr } = state
  const { $from, $to, from, to } = selection
  const isFromElsewhere = readPasted(text).some(({ kind }) => kind !== 'plain')
  if ($from.sameParent($to) || isFromElsewhere) return

  const { gone } = news.getState(state)!
  const lines: ({ from: number; to: number } | 'gone')[] = []
  doc.nodesBetween(from, to, (line, pos) => {
    // One that is crossed out stands there as well, for someone who reads the page.
    for (const one of gone)
      if (one.pos === pos && pos > from && hasWords(one.line))
        lines.push('gone')
    const start = Math.max(from, pos + 1)
    const end = Math.min(to, pos + 1 + line.content.size)
    if (doc.textBetween(start, end).trim()) lines.push({ from: start, to: end })
    return false
  })
  const words = text.split(/[\n\ufffc]+/).filter((line) => line.trim())
  if (words.length !== lines.length) return

  for (const line of lines.reverse()) {
    const now = words.pop()!
    if (line !== 'gone') tr.insertText(now, line.from, line.to)
  }
  const end = tr.mapping.map(to)
  return tr.setSelection(TextSelection.create(tr.doc, from, end))
}

/** What fills a page again that a phone has just emptied. */
const refills = new WeakMap<EditorView, () => void>()

/**
 * Empties what is selected, as a phone asks for it. When it does so to put something
 * else there, that is handed in at once.
 */
export function empty(view: EditorView) {
  const { state } = view
  const scroller = scrollerOf(view)
  const top = scroller.scrollTop
  const at = Date.now()
  // A step of its own, which can be taken back without anything else.
  deleteSelection(state, (tr) => view.dispatch(closeHistory(tr)))
  const { doc } = view.state
  refills.set(view, () => {
    if (view.state.doc !== doc || Date.now() - at > AT_ONCE) return
    const was = news.getState(state)
    undoNoScroll(view.state, (tr) => view.dispatch(tr.setMeta(news, () => was)))
    scroller.scrollTop = top
  })
}

/**
 * Takes in several lines that a phone's keyboard hands over at once: copied ones, or
 * those that were selected, in capitals or corrected.
 */
export function handIn(view: EditorView, data: string) {
  refills.get(view)?.()
  const { state, dispatch } = view
  const text = data.replace(box, '\n☐ ')
  if (!text.trim()) enter(state, dispatch)
  else dispatch(intoLines(state, data) ?? paste(state, text).scrollIntoView())
}
