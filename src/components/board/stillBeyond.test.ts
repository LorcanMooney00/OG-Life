import { expect, it } from 'vitest'
import { scaleOf } from '../../scene/bookcase'
import { seenAt } from '../../scene/eyes'
import { eyeAt } from '../../scene/renderer'
import { BOARD } from '../../scene/room/boards'
import { folded } from '../../scene/room/fold'
import { divided } from '../../scene/room/wainscot'
import type { Hung } from '../../scene/size'
import { atBoard, standing } from '../../scene/walk'
import { stillAt } from './still'
import { BOARDS } from './stillBeyond'

const SCREENS: [number, number][] = [
  [390, 844],
  [1470, 830],
]
const spot = { left: -700, top: 200, width: 2000, height: 700 }
const placed = (zoom: number, top = spot.top) => ({
  ...{ spot: { ...spot, top }, zoom, scale: 1, middle: 0, pens: {} },
})

it('has rail, fields and floor where the scene has them', () => {
  for (const [width, height] of SCREENS)
    // As small as one can start with, and larger.
    for (const zoom of [0.6, 0.8, 1, 2]) {
      const { k } = scaleOf(width, height)
      const eye = eyeAt(width, height)
      const hung = { ...{ k, end: 500, wide: 520, crown: 300, foot: -300 } }
      const size = [width, height, eye]
      const room = { ...hung, ...{ ahead: 0, rear: -100 } } as Hung
      const held = { spot, zoom, above: 132 }
      const board = standing(room, size, held)
      const { corner, floor, rail, wall } = board
      const { at: eyes, ...aim } = atBoard(board, board.page, size)
      /** Where a spot of the wall is on the screen. */
      const seen = (across: number, up: number) => {
        const spot = folded(board, 'board', [across, up, wall])
        const [x, y, z] = spot.map((n, i) => n - eyes[i])
        return seenAt({ width, height, eye, ...aim }, [x, y, z + eye])
      }
      const { first } = divided({ k, corner, floor, rail }, 'board')
      const { left: upright, top: foot, near: is } = seen(first, floor)

      const at = stillAt(placed(zoom), [width, height])
      expect(parseFloat(at['rail-at'])).toBeCloseTo(seen(first, rail).top, 6)
      expect(parseFloat(at['floor-at'])).toBeCloseTo(foot, 6)
      expect(parseFloat(at['wall-left']) - 288 * k * is).toBeCloseTo(upright, 6)
      // In the corner two boards of the floor meet, or the same two of the next ones.
      const [wide, , aside, high, middle, level] = at['floor-lies']
        .match(/-?[\d.]+(e-?\d+)?/g)!
        .map(Number)
      expect(wide).toBeCloseTo(BOARD * k * is, 6)
      expect(level + high).toBeCloseTo(foot, 6)
      const meet = seen(corner, floor).left
      const rounds = (meet - middle - aside) / wide / BOARDS
      expect(rounds).toBeCloseTo(Math.round(rounds), 6)
    }
})

it('looks down on the floor, however far up that is', () => {
  const [size] = SCREENS
  const eyesAt = (top: number) => {
    const at = stillAt(placed(0.2, top), size)
    const [, , , high, , eyes] = at['floor-lies'].slice(7, -1).split(', ')
    return [+high, +eyes, parseFloat(at['floor-at'])]
  }
  const [, eyes] = eyesAt(500)
  expect(eyes).toBe(422)
  const [high, above, floor] = eyesAt(-200)
  expect(floor).toBeLessThan(422)
  expect(high).toBeCloseTo(0.32 * 844, 6)
  expect(above).toBeCloseTo(floor - 0.32 * 844, 6)
})

it('is only there for whoever sees past the light around the board', () => {
  const [phone, laptop] = SCREENS
  const fadedAt = (left: number, zoom = 1, size = phone) => {
    const at = { ...placed(zoom, 64), spot: { ...spot, left, top: 64 } }
    return +stillAt(at, size).faded
  }
  // As far as a phone goes over the wall on either side.
  for (const left of [-700, 200, 390 - 200 - 2000]) {
    expect(fadedAt(left)).toBe(0)
    expect(fadedAt(left, 2)).toBe(0)
  }
  // One sees a little of what is beyond, and then more.
  expect(fadedAt(250)).toBeGreaterThan(0)
  expect(fadedAt(250)).toBeLessThan(0.5)
  expect(fadedAt(1470 - 320 - 2000, 1, laptop)).toBe(1)
  // It is there before it is needed.
  expect(fadedAt(-700, 0.95)).toBeCloseTo(0.5, 6)
  expect(fadedAt(-700, 0.89)).toBe(1)
})
