import { undo } from 'prosemirror-history'
import { TextSelection, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { open, pageWith, seen, typing } from './forTests'
import { phoneKeyboard } from './phoneKeyboard'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.runAllTimers()
  vi.unstubAllGlobals()
})

/** A phone goes on with what it has asked for once this is over. */
const asked = Promise.resolve()

/** A page, and a phone that asks for something before it does it. */
function onPhone(state: EditorState) {
  const { page } = open(state)
  const posAtDOM = (_: unknown, offset: number) => offset
  const view = Object.assign(page, { posAtDOM }) as unknown as EditorView
  /** What the browser has selected, which the page only hears of when it changes. */
  const select = (from: number, to: number) => {
    const { state } = page
    vi.stubGlobal('getSelection', () => ({
      getRangeAt() {
        const now = page.state === state ? { from, to } : page.state.selection
        return { startOffset: now.from, endOffset: now.to }
      },
    }))
  }
  select(state.selection.from, state.selection.to)
  const { handleDOMEvents, handleKeyPress } = phoneKeyboard.props
  const ask = (inputType: string, data?: string) =>
    handleDOMEvents!.beforeinput!.call(phoneKeyboard, view, {
      inputType,
      data,
      preventDefault() {},
    } as InputEvent)
  const tell = () =>
    handleDOMEvents!.input!.call(phoneKeyboard, view, {} as InputEvent)
  const press = (key: string) =>
    handleKeyPress!.call(phoneKeyboard, view, { key } as KeyboardEvent)
  return { page, select, ask, tell, press }
}

test('turns away what a phone does after Backspace all the same', () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  ask('deleteContentBackward')
  page.dispatch(page.state.tr.delete(4, 7))
  expect(seen(page.state)).toEqual(['☐ milk', '|tea', ''])
})

test('also when the phone asks for more in the same breath', async () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea|', '☐ '))
  ask('deleteContentBackward')
  ask('insertText', 'TEA\nJAM')
  // What it did in between is read only now.
  page.dispatch(page.state.tr.delete(4, 7))
  await asked
  expect(seen(page.state)).toEqual(['☐ milk', '☐ TEA', '☐ JAM|', '☐ '])
})

test('puts back lines that only the phone had selected, for Shift', async () => {
  const lines = ['Hall', 'Walking boots', '☑ coats', 'bulb| for Pat', '']
  const { page, select, ask } = onPhone(pageWith(...lines))
  select(15, 33)
  ask('deleteContentBackward')
  expect(seen(page.state)).toEqual(['Hall', 'Walking | for Pat', ''])
  ask('insertText', 'BOOTS\n\n\ufffc\nCOATS\n\nBULB')
  await asked
  expect(seen(page.state)).toEqual([
    'Hall',
    'Walking |BOOTS',
    '☑ COATS',
    'BULB| for Pat',
    '',
  ])
  // Another keyboard may hand them in without a word about the old ones.
  const over = onPhone(pageWith('Walking boots', '☑ coats', '|'))
  over.select(9, 21)
  over.ask('insertText', 'BOOTS\n\n\ufffc\nCOATS')
  await asked
  expect(seen(over.page.state)).toEqual(['Walking |BOOTS', '☑ COATS|', ''])
  // At the start of a line, where it selects the end of the one above, it is Backspace.
  const other = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  other.select(5, 7)
  other.ask('deleteContentBackward')
  expect(seen(other.page.state)).toEqual(['☐ milk', '|tea', ''])
})

test('takes back no more than what the phone has emptied', async () => {
  const { page, ask } = onPhone(pageWith('☐ milk|', '☐ '))
  typing('s')(page.state, page.dispatch)
  const { doc, tr } = page.state
  page.dispatch(tr.setSelection(TextSelection.create(doc, 1, 6)))
  ask('deleteContentBackward')
  ask('insertText', 'Milks\nJam')
  await asked
  expect(seen(page.state)).toEqual(['☐ Milks', '☐ Jam|', '☐ '])
  undo(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(['☐ |milks|', '☐ '])
})

test('takes nothing back that someone rubbed out themselves', async () => {
  const lines = pageWith('Shop', '☐ |milk', '☑ tea|', '☐ ')
  const { page, ask } = onPhone(lines)
  ask('deleteContentBackward')
  vi.advanceTimersByTime(1000)
  ask('insertText', 'jam\neggs')
  await asked
  expect(seen(page.state)).toEqual(['Shop', '☐ jam', '☐ eggs|', '☐ '])
})

test('nor once something else was written', async () => {
  const { page, ask } = onPhone(pageWith('☐ |milk|', '☐ '))
  ask('deleteContentBackward')
  ask('insertText', 'x')
  await asked
  typing('x')(page.state, page.dispatch)
  ask('insertText', '\ntea')
  await asked
  expect(seen(page.state)).toEqual(['☐ x', '☐ tea|', '☐ '])
})

test('sets the pen anew where it is, so that the phone forgets old colours', async () => {
  const { page, ask, tell } = onPhone(pageWith('☑ milk', '|'))
  ask('deleteContentBackward')
  expect(seen(page.state)).toEqual(['☑ milk|', ''])
  const pen = { focusNode: {}, focusOffset: 4, collapse: vi.fn() }
  vi.stubGlobal('getSelection', () => pen)
  tell()
  await asked
  expect(pen.collapse).toHaveBeenCalledWith(pen.focusNode, 4)
})

test('keeps a letter that comes straight after Backspace', async () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  ask('deleteContentBackward')
  ask('insertText', 's')
  await asked
  typing('s')(page.state, page.dispatch)
  expect(seen(page.state)).toEqual(['☐ milk', 's|tea', ''])
})

test('hears every Backspace of a key that is held down', () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  ask('deleteContentBackward')
  ask('deleteContentBackward')
  expect(seen(page.state)).toEqual(['☐ milk|tea', '☐ '])
})

test('answers to Return over several lines on Android, where nobody else does', () => {
  const lines = pageWith('☐ mi|lk', '☐ tea', 'plain| words', '')
  const { page, press } = onPhone(lines)
  expect(press('Enter')).toBeFalsy()
  vi.stubGlobal('navigator', { userAgent: 'Android 15; Pixel 8' })
  expect(press('x')).toBeFalsy()
  expect(press('Enter')).toBe(true)
  expect(seen(page.state)).toEqual(['☐ mi', '☐ | words', '☐ '])
  // Within a line the phone splits it by itself, and that is read.
  expect(press('Enter')).toBeFalsy()
})
