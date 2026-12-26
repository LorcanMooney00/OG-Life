import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keepShown } from './keepShown'

type Scene = { renderer: { canvas: EventTarget } }
/** The scene that is there, if its graphics are not gone, and what happened with it. */
let scene: Scene | null
let did: string[]
let page: EventTarget & { hidden: boolean }

const make = () => ({ renderer: { canvas: new EventTarget() } })
const graphics = {
  ready: () => scene,
  prepare: async () => {
    did.push('made')
    scene ??= make()
  },
}
const show = (_: Scene, isAgain: boolean) => {
  did.push(isAgain ? 'shown again' : 'shown')
  return () => void did.push('taken off')
}
const settled = () => vi.advanceTimersByTimeAsync(0)
/** The device takes the graphics away. */
async function lose() {
  const { canvas } = scene!.renderer
  scene = null
  canvas.dispatchEvent(new Event('webglcontextlost'))
  await settled()
}
/** The reader goes to another app, or comes back. */
async function look(isHere: boolean) {
  page.hidden = !isHere
  page.dispatchEvent(new Event('visibilitychange'))
  await settled()
}
/** What happened since this was asked last. */
const news = () => did.splice(0)

beforeEach(() => {
  vi.useFakeTimers()
  page = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', page)
  scene = make()
  did = []
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('it is shown at once if the canvas is ready, or else once it is', async () => {
  keepShown(graphics, show)
  expect(news()).toEqual(['shown'])
  scene = null
  keepShown(graphics, show)
  expect(news()).toEqual(['made'])
  await settled()
  expect(news()).toEqual(['shown'])
})

test('it is drawn on a new canvas whenever the graphics were lost', async () => {
  const leave = keepShown(graphics, show)
  news()
  await lose()
  expect(news()).toEqual(['taken off', 'made', 'shown again'])
  vi.advanceTimersByTime(60_000)
  await lose()
  expect(news()).toEqual(['taken off', 'made', 'shown again'])
  leave()
  expect(news()).toEqual(['taken off'])
})

test('lost while nobody can see it, it is made once they come back', async () => {
  const leave = keepShown(graphics, show)
  news()
  await look(false)
  await lose()
  vi.advanceTimersByTime(60_000)
  expect(news()).toEqual(['taken off'])
  await look(true)
  expect(news()).toEqual(['made', 'shown again'])
  // They go away again right after, and so do the graphics.
  vi.advanceTimersByTime(800)
  await look(false)
  await lose()
  expect(news()).toEqual(['taken off'])
  await look(true)
  expect(news()).toEqual(['made', 'shown again'])
  leave()
})

test('left while it is out of sight, nothing is made at all', async () => {
  const leave = keepShown(graphics, show)
  news()
  await look(false)
  await lose()
  leave()
  await look(true)
  expect(news()).toEqual(['taken off'])
})

test('a device that takes them away again at once keeps the plain page', async () => {
  keepShown(graphics, show)
  await lose()
  news()
  vi.advanceTimersByTime(800)
  await lose()
  await look(false)
  await look(true)
  expect(news()).toEqual(['taken off'])
})

test('nothing comes back once it was left', async () => {
  const leave = keepShown(graphics, show)
  const { canvas } = scene!.renderer
  leave()
  canvas.dispatchEvent(new Event('webglcontextlost'))
  await settled()
  expect(news()).toEqual(['shown', 'taken off'])
  // Left while the new canvas is still being made.
  const other = keepShown(graphics, show)
  const { canvas: second } = scene!.renderer
  scene = null
  second.dispatchEvent(new Event('webglcontextlost'))
  other()
  await settled()
  expect(news()).toEqual(['shown', 'taken off', 'made'])
})
