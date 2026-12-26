import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { image } from '../../scene/image'
import { stillShown } from './stillShown'

vi.mock('../../scene/image', () => ({ image: vi.fn() }))

const [NONE, WOOD, LIGHT] = ['none', 'url("/wood.webp")', 'url("/light.webp")']
const room = {
  matches: () => true,
  children: [
    { backgroundImage: `linear-gradient(red, blue), ${WOOD}, ${WOOD}` },
    { borderImageSource: LIGHT },
  ],
} as unknown as Element

beforeAll(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', { hidden: false })
  vi.stubGlobal('requestAnimationFrame', (then: () => void) => setTimeout(then))
  vi.stubGlobal('getComputedStyle', (part: object, piece: string | null) => ({
    ...{ backgroundImage: NONE, borderImageSource: NONE },
    ...(piece ? {} : part),
  }))
})
beforeEach(() => void vi.mocked(image).mockReset())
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

it('waits for every picture of the room, and for none twice', async () => {
  let come = () => {}
  vi.mocked(image).mockReturnValue(
    new Promise((done) => (come = () => done(null!))),
  )
  const said = watch(stillShown(room))
  await vi.advanceTimersByTimeAsync(500)
  expect(vi.mocked(image).mock.calls.flat()).toEqual([
    '/wood.webp',
    '/light.webp',
  ])
  expect(said.isOver).toBe(false)
  come()
  await vi.advanceTimersByTimeAsync(20)
  expect(said.isOver).toBe(true)
})

it('goes on after a second without one that does not come', async () => {
  vi.mocked(image).mockReturnValue(new Promise(() => {}))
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
