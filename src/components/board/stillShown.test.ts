import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { unpackStill } from './stillPictures'
import { stillShown } from './stillShown'

vi.mock('./stillPictures', () => ({ unpackStill: vi.fn() }))

const room = { matches: () => true } as unknown as Element

beforeAll(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', { hidden: false })
  vi.stubGlobal('requestAnimationFrame', (then: () => void) => setTimeout(then))
})
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Says whether that is over yet. */
function watch(wait: Promise<void>) {
  const said = { isOver: false }
  void wait.then(() => (said.isOver = true))
  return said
}

it('waits for the pictures of the room', async () => {
  let come = () => {}
  vi.mocked(unpackStill).mockReturnValue(
    new Promise((done) => (come = () => done([]))),
  )
  const said = watch(stillShown(room))
  await vi.advanceTimersByTimeAsync(500)
  expect(said.isOver).toBe(false)
  come()
  await vi.advanceTimersByTimeAsync(20)
  expect(said.isOver).toBe(true)
})

it('goes on after a second without one that does not come', async () => {
  vi.mocked(unpackStill).mockReturnValue(new Promise(() => {}))
  const said = watch(stillShown(room))
  await vi.advanceTimersByTimeAsync(990)
  expect(said.isOver).toBe(false)
  await vi.advanceTimersByTimeAsync(30)
  expect(said.isOver).toBe(true)
})

it('has nothing to wait for without a room', async () => {
  const said = watch(stillShown(null))
  await Promise.resolve()
  expect(said.isOver).toBe(true)
})
