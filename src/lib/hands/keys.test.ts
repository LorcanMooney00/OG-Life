import { expect, it } from 'vitest'
import { wayOf } from './keys'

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
