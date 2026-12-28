import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { goneAcross, isGoingAcross } from '../../lib/hands/across'
import { comeBack, placeOf, setMover } from './glide'
import { drawn, mover, show, view } from './fakes/fakeWall'
import { goToBookcase, isOnBookcase } from './bookcase'

vi.mock('./bookcase', () => ({
  isOnBookcase: vi.fn(() => false),
  goToBookcase: vi.fn(),
}))
vi.mock('../../scene/library', () => ({ readyLibrary: () => undefined }))

/** The room is drawn, and the reader is in front of the board. */
beforeEach(() => {
  vi.clearAllMocks()
  view.closest = ((what: string) =>
    what === '[data-drawn]' ? {} : null) as never
})
const pinch = (by: number, spot: [number, number], pictures = 90) => {
  mover.hold(true)
  for (let i = 0; i < pictures; i++) {
    mover.pinch(by, spot)
    show(1)
  }
}
const overall = () => placeOf()!.overall

it('goes back into the corner of a room that is drawn, wherever the fingers are', () => {
  pinch(0.95, [700, 100])
  mover.letGo([0, 0])
  show(200)
  expect(overall()!.part).toBe(1)
  for (const n of overall()!.look) expect(Math.abs(n)).toBeLessThanOrEqual(1)
})
it('stays straight in front of it without one', () => {
  view.closest = () => null
  pinch(0.95, [700, 100])
  expect(overall()).toBeUndefined()
})
it('gets there and back without a jump', () => {
  mover.hold(true)
  let last = 0
  for (const by of [0.97, 1.03])
    for (let i = 0; i < 90; i++) {
      mover.pinch(by, [300, 300])
      show(1)
      const part = overall()?.part ?? 0
      expect(Math.abs(part - last)).toBeLessThan(0.1)
      last = part
    }
  expect(last).toBe(0)
})
it('is as deep in the corner after some steps with a key', () => {
  for (let i = 0; i < 14; i++) {
    mover.enlarge(0.8, [400, 350], 90)
    show(20)
  }
  show(200)
  expect(overall()!.part).toBe(1)
})
it('goes to the bookcase for whoever wants to be closer to that', () => {
  pinch(0.95, [400, 350])
  vi.mocked(isOnBookcase).mockReturnValue(true)
  const { zoom } = mover
  // Fingers that let go a little don't mean that, however often.
  pinch(1.05, [100, 300], 2)
  mover.pinch(0.99, [100, 300])
  mover.pinch(1.1, [100, 300])
  expect(goToBookcase).not.toHaveBeenCalled()
  pinch(1.05, [100, 300], 12)
  expect(goToBookcase).toHaveBeenCalledOnce()
  expect(mover.zoom).toBe(zoom)
  // Keys mean nothing that is anywhere.
  mover.letGo([0, 0])
  show(100)
  mover.enlarge(1.25, [400, 350], 90)
  show(100)
  expect(goToBookcase).toHaveBeenCalledOnce()
  expect(mover.zoom).toBeGreaterThan(zoom)
})
it('is as it starts for whoever comes back from the shelves and had it any smaller', () => {
  const home = (): [number, number] => [2100, 1500]
  setMover(mover, { straight: (x) => x, drawn: () => drawn, home })
  for (const size of [0.9, 0.5, 0.05]) {
    mover.goTo([2200, 1500], size)
    show(200)
    expect(mover.zoom).toBeLessThan(1)
    comeBack()
    show(200)
    expect(mover.zoom).toBe(1)
    expect(mover.at).toEqual(home())
  }
})
it('is where it was left by whoever had it as large as usual, or larger', () => {
  const home = (): [number, number] => [2100, 1500]
  setMover(mover, { straight: (x) => x, drawn: () => drawn, home })
  for (const size of [1, 1.4]) {
    mover.goTo([2200, 1500], size)
    show(200)
    const { at } = mover
    comeBack()
    show(200)
    expect(mover.zoom).toBe(size)
    expect(mover.at).toEqual(at)
  }
})

it('goes there with one click of a wheel', () => {
  pinch(0.95, [400, 350])
  mover.letGo([0, 0])
  show(200)
  vi.mocked(isOnBookcase).mockReturnValue(true)
  mover.enlarge(1.05, [100, 300], 0)
  expect(goToBookcase).not.toHaveBeenCalled()
  mover.enlarge(1.15, [100, 300], 60)
  expect(goToBookcase).toHaveBeenCalledOnce()
})
it('is as deep in the corner once the board has got wider, or the phone is turned', () => {
  pinch(0.95, [700, 100])
  mover.drag([40, 0])
  mover.letGo([0, 0])
  show(200)
  const { zoom } = mover
  const [look] = overall()!.look
  Object.assign(view.parts['.board-room'], { offsetWidth: 3700 })
  Object.assign(view.parts['.whiteboard'], { offsetWidth: 3400 })
  mover.tell()
  show(5)
  expect(mover.zoom).not.toBeCloseTo(zoom, 4)
  expect(overall()!.part).toBe(1)
  expect(Math.abs(overall()!.look[0] - look)).toBeLessThanOrEqual(1)
})
it('is one movement on a trackpad until that pauses', () => {
  const at = (timeStamp: number) => isGoingAcross({ timeStamp })
  vi.spyOn(performance, 'now').mockReturnValue(5000)
  goneAcross()
  expect([at(4990), at(5300), at(5600), at(6100), at(6110)]).toEqual([
    ...[true, true, true, false, false],
  ])
})
afterEach(() => void vi.restoreAllMocks())
