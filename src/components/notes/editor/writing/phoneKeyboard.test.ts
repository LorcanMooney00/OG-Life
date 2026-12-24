import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { open, pageWith, seen, typing } from './forTests'
import { phoneKeyboard } from './phoneKeyboard'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.runAllTimers()
  vi.unstubAllGlobals()
})

/** A page, and a phone that asks for something before it does it. */
function onPhone(state: EditorState) {
  const { page } = open(state)
  const view = page as unknown as EditorView
  const { handleDOMEvents, handleKeyPress } = phoneKeyboard.props
  const ask = (inputType: string, data?: string) =>
    handleDOMEvents!.beforeinput!.call(phoneKeyboard, view, {
      inputType,
      data,
      preventDefault() {},
    } as InputEvent)
  const press = (key: string) =>
    handleKeyPress!.call(phoneKeyboard, view, { key } as KeyboardEvent)
  return { page, ask, press }
}

test('turns away what a phone does after Backspace all the same', () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  ask('deleteContentBackward')
  page.dispatch(page.state.tr.delete(4, 7))
  expect(seen(page.state)).toEqual(['☐ milk', '|tea', ''])
})

test('keeps a letter that comes straight after Backspace', () => {
  const { page, ask } = onPhone(pageWith('☐ milk', '☐ |tea', '☐ '))
  ask('deleteContentBackward')
  ask('insertText', 's')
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
