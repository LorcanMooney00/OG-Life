import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { expect, test } from 'vitest'
import { open, pageWith, seen, typing } from './forTests'
import { phoneKeyboard } from './phoneKeyboard'

/** A page, and a phone that asks for something before it does it. */
function onPhone(state: EditorState) {
  const { page } = open(state)
  const { beforeinput } = phoneKeyboard.props.handleDOMEvents!
  const ask = (inputType: string, data?: string) =>
    beforeinput!.call(
      phoneKeyboard,
      page as unknown as EditorView,
      { inputType, data, preventDefault() {} } as InputEvent,
    )
  return { page, ask }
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
