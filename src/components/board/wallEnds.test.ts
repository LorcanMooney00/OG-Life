import { beforeEach, describe, expect, it } from 'vitest'
import { close, mover, seenAt, show, underAt, view } from './fakes/fakeWall'

const fingers: [number, number] = [400, 320]
/** What is under them, and where one sees that by now. */
let under: number[]
const seen = () => seenAt(under)

describe.each([0.8, 1, 1.6])(
  'at the foot of the wall, %f times as large',
  (size) => {
    beforeEach(() => {
      mover.enlarge(size, fingers, 0)
      for (let i = 0; i < 3; i++) {
        mover.push([0, 3000], 1)
        show(60)
      }
      under = underAt(fingers)
    })

    it('goes on from there once lines were ticked off, and stays where it is put', () => {
      view.getShorter(200)
      show(3)
      mover.hold()
      mover.drag([0, -6])
      show(1)
      close(seen(), [400, 326], 0)
      mover.letGo([0, 0])
      show(80)
      close(seen(), [400, 326], 0)
      expect(mover.isMoving).toBe(false)
    })
    it('is made smaller from there around the fingers', () => {
      view.getShorter(200)
      mover.hold(true)
      mover.pinch(0.99, fingers)
      show(1)
      // The wall itself ends a little sooner then.
      close(seen(), fingers, -1)
    })
    it('stays under both fingers when the second comes while the first is past the end', () => {
      mover.hold()
      for (let i = 0; i < 20; i++) {
        mover.drag([0, 12])
        show(1)
      }
      under = underAt(fingers)
      mover.hold(true)
      mover.pinch(1.01, fingers)
      show(1)
      close(seen(), fingers, 0)
      mover.letGo([0, 0])
      show(80)
      close(seen(), fingers, 0)
    })
  },
)

it('comes to rest when it is pushed, and then made smaller than it gets', () => {
  mover.enlarge(0.01, fingers, 0)
  show(20)
  mover.push([300, 0], 60)
  show(6)
  mover.enlarge(0.9, fingers, 0)
  show(60)
  expect(mover.isMoving).toBe(false)
})
