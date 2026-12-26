import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keepShown } from './keepShown'

type Scene = { renderer: { canvas: EventTarget } }
/** The scene that is there, if its graphics are not gone, and what happened with it. */
let scene: Scene | null
let did: string[]
let made = 0

const make = () => ({ renderer: { canvas: new EventTarget() } })
const graphics = {
  ready: () => scene,
  prepare: vi.fn(async () => {
    made++
    scene ??= make()
  }),
}
const show = (_: Scene, isAgain: boolean) => {
  did.push(isAgain ? 'shown again' : 'shown')
  return () => void did.push('taken off')
}
/** The device takes the graphics away. */
async function lose() {
  const { canvas } = scene!.renderer
  scene = null
  canvas.dispatchEvent(new Event('webglcontextlost'))
  await settled()
}
const settled = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] })
  scene = make()
  did = []
  made = 0
})
afterEach(() => void vi.useRealTimers())

test('it is shown at once if the canvas is ready, or else once it is', async () => {
  keepShown(graphics, show)
  expect(did).toEqual(['shown'])
  scene = null
  keepShown(graphics, show)
  expect(did).toHaveLength(1)
  await settled()
  expect(did).toEqual(['shown', 'shown'])
})

test('it is drawn on a new canvas whenever the graphics were lost', async () => {
  const leave = keepShown(graphics, show)
  await lose()
  expect(did).toEqual(['shown', 'taken off', 'shown again'])
  vi.advanceTimersByTime(60_000)
  await lose()
  expect(did.slice(3)).toEqual(['taken off', 'shown again'])
  leave()
  expect(did.slice(5)).toEqual(['taken off'])
})

test('a device that takes them away again at once keeps the plain page', async () => {
  keepShown(graphics, show)
  await lose()
  vi.advanceTimersByTime(800)
  await lose()
  expect(did).toEqual(['shown', 'taken off', 'shown again', 'taken off'])
  expect(made).toBe(1)
})

test('nothing comes back once it was left', async () => {
  const leave = keepShown(graphics, show)
  const { canvas } = scene!.renderer
  leave()
  canvas.dispatchEvent(new Event('webglcontextlost'))
  await settled()
  expect(did).toEqual(['shown', 'taken off'])
  // Left while the new canvas is still being made.
  const other = keepShown(graphics, show)
  const { canvas: second } = scene!.renderer
  scene = null
  second.dispatchEvent(new Event('webglcontextlost'))
  other()
  await settled()
  expect(did.slice(2)).toEqual(['shown', 'taken off'])
})
