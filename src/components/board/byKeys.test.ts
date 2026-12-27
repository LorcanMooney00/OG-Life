import { afterEach, expect, it, vi } from 'vitest'
import { pressKey, takeKeys, wayOf } from './byKeys'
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
    { isTall: true, push } as unknown as Mover,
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

/** What a key on something does with how large the board is, in a window of 1000 by 800
 * pixels under a bar of 60. */
const sizeOn = (on: string, key: string, more: object = {}) => {
  const [enlarge, come, push] = [vi.fn(), vi.fn(), vi.fn()]
  const preventDefault = vi.fn()
  const isIn = (names: string) =>
    on.split(' in ').some((one) => names.split(', ').includes(one))
  const target = { closest: (names: string) => (isIn(names) ? {} : null) }
  const sight = { left: 0, top: 60, width: 1000, height: 800 }
  pressKey(
    { key, ...none, defaultPrevented: false, preventDefault, ...more, target } as unknown as KeyboardEvent, // prettier-ignore
    {
      parentElement: { getBoundingClientRect: () => sight },
    } as unknown as HTMLElement,
    { enlarge, come, push, isTall: true } as unknown as Mover,
  )
  const [how] = [...enlarge.mock.calls, ...come.mock.calls]
  expect(preventDefault).toHaveBeenCalledTimes(how ? 1 : 0)
  return how
}
it('makes the board larger and smaller around the middle, and as large as usual', () => {
  const [larger, middle, slowly] = sizeOn('a', '+')
  expect(larger).toBeGreaterThan(1.1)
  expect(middle).toEqual([500, 460])
  expect(slowly).toBeGreaterThan(0)
  expect(sizeOn('a', '=')).toEqual([larger, middle, slowly])
  expect(sizeOn('a', '-')[0]).toBeCloseTo(1 / larger)
  // It walks there, and has no size of its own.
  expect(sizeOn('a', '0')).toEqual([middle])
  // On many keyboards it takes Shift.
  expect(sizeOn('button', '+', { shiftKey: true })[0]).toBe(larger)
  // One that is held down comes thirty times in a second.
  expect(sizeOn('a', '+', { repeat: true })[0]).toBeLessThan(1.1)
})
it('leaves those keys to whoever writes, to the browser, and to a slip', () => {
  const box = 'input'
  const field = 'input:not([type="checkbox"])'
  for (const on of [field, 'textarea', 'select', '[contenteditable]', 'dialog'])
    expect(sizeOn(on, '0')).toBeUndefined()
  // Nothing is written in a box to tick, but it may be on a slip.
  expect(sizeOn(box, '+')).toBeDefined()
  expect(sizeOn(box + ' in dialog', '+')).toBeUndefined()
  for (const held of ['ctrlKey', 'metaKey', 'altKey'])
    expect(sizeOn('a', '+', { [held]: true })).toBeUndefined()
})

afterEach(() => vi.unstubAllGlobals())
it('takes the keys that are pressed beside it as well, but not under a slip', () => {
  const page = new EventTarget()
  const body = { closest: () => null }
  const line = { ...body }
  const tab = { closest: (names: string) => (/button/.test(names) ? {} : null) }
  let slip: object | null = null
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', { querySelector: () => slip })
  const push = vi.fn()
  const view = {
    parentElement: { clientWidth: 1000, clientHeight: 800 },
    contains: (el: object) => el === line,
  }
  const mover = { isTall: true, push } as unknown as Mover
  const stop = takeKeys(view as unknown as HTMLElement, mover)
  const type = (target: object, key = 'ArrowDown') => {
    const event = Object.assign(new Event('keydown'), { key })
    Object.defineProperty(event, 'target', { value: target })
    page.dispatchEvent(event)
  }
  type(body)
  type(tab)
  expect(push).toHaveBeenCalledTimes(2)
  // This one opens the shelf.
  type(tab, ' ')
  // The board hears of these by itself.
  type(line)
  slip = {}
  type(body)
  slip = null
  stop()
  type(body)
  expect(push).toHaveBeenCalledTimes(2)
})
