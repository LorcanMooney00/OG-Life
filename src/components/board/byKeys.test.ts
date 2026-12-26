import { expect, it, vi } from 'vitest'
import { pressKey, wayOf } from './byKeys'
import type { Mover } from './mover'

const none = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false }
const press = (key: string, held: Partial<typeof none> = {}, below = true) =>
  wayOf({ key, ...none, ...held }, [1000, 800], below)

it('goes as far as in any browser', () => {
  expect(press('ArrowRight')).toEqual([40, 0])
  expect(press('ArrowUp')).toEqual([0, -40])
  expect(press('PageDown')).toEqual([0, 700])
  expect(press('PageUp')).toEqual([0, -700])
  expect(press(' ')).toEqual([0, 700])
  expect(press(' ', { shiftKey: true })).toEqual([0, -700])
  expect(press('Home')).toEqual([0, -Infinity])
  expect(press('End', { ctrlKey: true })).toEqual([0, Infinity])
})
it('goes by pages and all the way with the arrows of a Mac', () => {
  expect(press('ArrowDown', { altKey: true })).toEqual([0, 700])
  expect(press('ArrowUp', { metaKey: true })).toEqual([0, -Infinity])
})
it('goes sideways by pages where there is nothing above or below', () => {
  expect(press(' ', {}, false)).toEqual([875, 0])
  expect(press('PageUp', {}, false)).toEqual([-875, 0])
  expect(press('End', {}, false)).toEqual([Infinity, 0])
  expect(press('ArrowDown', {}, false)).toEqual([0, 40])
})
it('leaves to the browser what it goes back or looks for something with', () => {
  expect(press('ArrowLeft', { metaKey: true })).toBeUndefined()
  expect(press('ArrowLeft', { altKey: true })).toBeUndefined()
  expect(press('ArrowDown', { shiftKey: true })).toBeUndefined()
  expect(press('PageDown', { ctrlKey: true })).toBeUndefined()
  expect(press('f', { metaKey: true })).toBeUndefined()
  expect(press('Tab')).toBeUndefined()
})

/** Presses a key on something, and says whether that moves the board. */
const pressOn = (on: string, key: string, defaultPrevented = false) => {
  const push = vi.fn()
  const preventDefault = vi.fn()
  const closest = (names: string) =>
    names.split(', ').includes(on) ? {} : null
  const e = { key, ...none, defaultPrevented, preventDefault }
  pressKey(
    { ...e, target: { closest } as unknown as Element },
    { parentElement: { clientWidth: 1000, clientHeight: 800 } } as HTMLElement,
    { end: () => [2000, 200], push } as unknown as Mover,
  )
  expect(preventDefault).toHaveBeenCalledTimes(push.mock.calls.length)
  return push.mock.calls.length > 0
}
it('leaves a key to what it is pressed on, if that has a use for it', () => {
  expect(pressOn('a', 'ArrowDown')).toBe(true)
  expect(pressOn('a', ' ')).toBe(true)
  expect(pressOn('button', 'ArrowDown')).toBe(true)
  expect(pressOn('button', ' ')).toBe(false)
  expect(pressOn('input', 'ArrowLeft')).toBe(false)
  expect(pressOn('dialog', 'PageDown')).toBe(false)
  expect(pressOn('a', 'ArrowDown', true)).toBe(false)
})
