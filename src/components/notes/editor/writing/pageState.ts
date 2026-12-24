import { history } from 'prosemirror-history'
import { EditorState, Selection } from 'prosemirror-state'
import { pageOf, waitingAfter, written } from '../rows'
import { drawing } from './drawing'
import { halfWord } from './halfWord'
import { keys } from './keys'
import { limit } from './limit'
import { news, startsOf } from './news'
import { phoneKeyboard } from './phoneKeyboard'
import { docOf, linesIn, nodeOf } from './schema'
import { waitingLine } from './waitingLine'

/** Typing without a pause this long is undone in one go. */
const BURST = 900

const plugins = [
  history({ newGroupDelay: BURST }),
  keys,
  phoneKeyboard,
  waitingLine,
  limit,
  news,
  drawing,
  halfWord,
]

export const newPage = (body: string) =>
  EditorState.create({ doc: docOf(pageOf(body)), plugins })

/** A page as it was left, without the empty lines at its end. */
export function asLeft(state: EditorState) {
  const lines = written(linesIn(state.doc))
  const end = startsOf(state.doc)[lines.length]
  const { tr } = state
  tr.replaceWith(end, state.doc.content.size, nodeOf(waitingAfter(lines)))
  tr.setSelection(Selection.atStart(tr.doc)).setMeta('addToHistory', false)
  return state.apply(tr)
}
