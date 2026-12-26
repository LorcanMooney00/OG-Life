import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Subject } from '../../lib/bricks/album'
import { photoOf, takePhoto } from './photos'

const scene = vi.hoisted(() => ({ busy: false, isTooHeavy: false, taken: 0 }))
vi.mock('../../lib/heavy', () => ({
  heavy: () => {},
  isLeftOut: () => scene.isTooHeavy,
}))
vi.mock('../../scene/library', () => {
  const library = {
    get busy() {
      return scene.busy
    },
    photo: () => ({ toDataURL: () => 'photo ' + ++scene.taken }),
  }
  return {
    prepareLibrary: async () => library,
    readyLibrary: () => library,
  }
})

/** A week of its own for each test, as what was taken once is kept. */
const week = (name: string) => ({ week: { name } }) as unknown as Subject
let page: object | null = null

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', { querySelector: () => page })
  page = null
  Object.assign(scene, { busy: false, isTooHeavy: false, taken: 0 })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('takes no photo while a page turns, and does once that is over', async () => {
  page = {}
  const subject = week('turning')
  const photo = takePhoto(subject)
  await vi.advanceTimersByTimeAsync(440)
  expect(scene.taken).toBe(0)
  page = null
  await vi.advanceTimersByTimeAsync(30)
  expect(await photo).toBe('photo 1')
  expect(photoOf(subject)).toBe('photo 1')
})

test('takes no photo while anything moves on the shelf', async () => {
  scene.busy = true
  const photo = takePhoto(week('moving'))
  await vi.advanceTimersByTimeAsync(200)
  expect(scene.taken).toBe(0)
  scene.busy = false
  await vi.advanceTimersByTimeAsync(30)
  expect(await photo).toBe('photo 1')
})

test('leaves out what was only wanted on a page that has been turned since', async () => {
  let isWanted = true
  page = {}
  const photo = takePhoto(week('gone'), () => isWanted)
  await vi.advanceTimersByTimeAsync(100)
  isWanted = false
  page = null
  await vi.advanceTimersByTimeAsync(60)
  expect(await photo).toBeUndefined()
  expect(scene.taken).toBe(0)
})

test('takes none once they have ended the app', async () => {
  scene.isTooHeavy = true
  expect(await takePhoto(week('heavy'))).toBeUndefined()
  expect(scene.taken).toBe(0)
})
