import { expect, it } from 'vitest'
import { scaleOf } from '../../scene/bookcase'
import { eyeAt } from '../../scene/renderer'
import { BOARD } from '../../scene/room/boards'
import { divided } from '../../scene/room/wainscot'
import type { Hung } from '../../scene/size'
import { HUNG, standing } from '../../scene/walk'
import { stillAt } from './still'
import { BOARDS } from './stillBeyond'

const SCREENS: [number, number][] = [
  [390, 844],
  [1470, 830],
]
const spot = { left: -100, top: 200, width: 2000, height: 700 }
const placed = (zoom: number, top = spot.top) => ({
  ...{ spot: { ...spot, top }, zoom, scale: 1, middle: 0, pens: {} },
})

it('has rail, fields and floor where the room has them, from anywhere', () => {
  for (const [width, height] of SCREENS)
    for (const zoom of [0.2, 0.7, 1, 2]) {
      const { k } = scaleOf(width, height)
      const eye = eyeAt(width, height)
      const hung = { ...{ k, end: 500, wide: 520, crown: 300, foot: -300 } }
      const room = { ...hung, ...{ ahead: 0, rear: -100 } } as Hung
      const size = [width, height, eye]
      const { left, top, rail, floor } = standing(room, size, spot, 132)
      // Whoever has the board there, and how large everything on the wall is for them.
      const x = left + (width / 2 - spot.left) / zoom
      const y = top - (height / 2 - spot.top) / zoom
      const is = 1 / (1 / zoom + (HUNG * k) / eye)
      const down = (at: number) => height / 2 + (y - at) * is

      const { at } = stillAt(placed(zoom), [width, height])
      expect(parseFloat(at['rail-at'])).toBeCloseTo(down(rail), 6)
      expect(parseFloat(at['floor-at'])).toBeCloseTo(down(floor), 6)

      const { first } = divided({
        ...{ k, floor, rail },
        bookcase: { right: 500 } as never,
        board: { left } as never,
      })
      const upright = width / 2 + (first - x) * is
      expect(parseFloat(at['wall-left']) - 120 * k * is).toBeCloseTo(upright, 6)
      // Under that two of the boards meet, or the same two of the next ones.
      const [board, , aside, high, middle, eyes] = at['floor-lies']
        .match(/-?[\d.]+(e-?\d+)?/g)!
        .map(Number)
      expect(board).toBeCloseTo(BOARD * k * is, 6)
      expect(eyes + high).toBeCloseTo(down(floor), 6)
      const rounds = (upright - middle - aside) / board / BOARDS
      expect(rounds).toBeCloseTo(Math.round(rounds), 6)
    }
})

it('looks down on the floor, however far up that is', () => {
  const [size] = SCREENS
  const eyesAt = (top: number) => {
    const { at } = stillAt(placed(0.2, top), size)
    const [, , , high, , eyes] = at['floor-lies'].slice(7, -1).split(', ')
    return [+high, +eyes, parseFloat(at['floor-at'])]
  }
  const [, eyes] = eyesAt(400)
  expect(eyes).toBe(422)
  const [high, above, floor] = eyesAt(-200)
  expect(floor).toBeLessThan(422)
  expect(high).toBeCloseTo(84.4, 6)
  expect(above).toBeCloseTo(floor - 84.4, 6)
})

it('is only there for whoever sees past the light around the board', () => {
  const [phone, laptop] = SCREENS
  const isSeen = (left: number, size = phone, zoom = 1) => {
    const at = { ...placed(zoom, 64), spot: { ...spot, left, top: 64 } }
    return stillAt(at, size).isBeyond
  }
  // As far as a phone goes over the wall on either side.
  expect([-700, 200, 390 - 200 - 2000].map((left) => isSeen(left))).toEqual(
    Array(3).fill(false),
  )
  expect(isSeen(250)).toBe(true)
  expect(isSeen(1470 - 250 - 2000, laptop)).toBe(true)
  // It is there before it is needed, as the light begins to fade.
  expect(isSeen(-700, phone, 0.99)).toBe(true)
})

it('leaves the light around the board as it is, until that gets smaller', () => {
  const faded = (zoom: number) => +stillAt(placed(zoom), SCREENS[0]).at.faded
  expect([2, 1].map(faded)).toEqual([0, 0])
  expect(faded(0.95)).toBeCloseTo(0.5, 6)
  expect(faded(0.89)).toBe(1)
})
