import { describe, expect, it } from 'vitest'
import { divide, type Row } from './divide'
import { talls, write } from './forTests'
import { shapeOf, type Wall } from './shape'

/** A window with columns of that width, where the writing has room for so much. */
const wallIn = (width: number, least: number, note: number): Wall => {
  const between = width < 681 ? 26 : 44
  return {
    ...{ least, furthest: width < 681 ? least + 1280 : least },
    ...{ around: 90, apart: 20 },
    widthOf: (columns) =>
      Math.max(width - 80, columns * (note + between) - between + 76),
  }
}
const PHONE = wallIn(393, 566, 293)
const LAPTOP = wallIn(1470, 546, 290)
const WALLS = [
  ...[PHONE, wallIn(360, 380, 270), wallIn(344, 596, 256)],
  // A phone on its side, and tablets.
  ...[wallIn(852, 380, 290), wallIn(820, 896, 380), wallIn(1180, 536, 320)],
  // A laptop with little on the board as well, a large screen, one on its side, and a
  // very wide one.
  ...[LAPTOP, wallIn(1470, 546, 380), wallIn(1920, 796, 317)],
  ...[wallIn(1080, 1636, 290), wallIn(2560, 796, 380)],
]

const boardWith = (areas: Row[][], wall: Wall) => {
  const { room, beside, wide } = shapeOf(areas, wall)
  const columns = areas.map((rows) => divide(rows, room))
  const width = wall.widthOf(2 * beside + Math.max(1, columns[2].length))
  return {
    ...{ room, beside },
    columns: columns.map(({ length }) => length),
    tallest: Math.max(...areas.flatMap((rows, i) => talls(rows, columns[i]))),
    /** How many times as wide as high it is, with its columns only and in all. */
    filled: width / (room + wall.around),
    shape: Math.max(width, wide) / (room + wall.around),
  }
}

describe('the shape of the board', () => {
  const usual = [write(7, 1), write(4, 3), write(3, 2, 1), write(8)]

  it('is that of a real one in any window, whatever is written on it', () => {
    const lists = [[], write(2), write(16, 1), write(60)]
    const all = WALLS.flatMap((wall) =>
      lists.flatMap((later) =>
        [[], write(6, 5), write(20)].flatMap((today) =>
          [write(3, 2, 1), write(20, 5, 3)].flatMap((goals) =>
            lists.map((shopping) =>
              boardWith([later, today, goals, shopping], wall),
            ),
          ),
        ),
      ),
    )
    const shapes = all.map(({ shape }) => shape)
    expect(Math.min(...shapes)).toBeGreaterThanOrEqual(1.4)
    expect(Math.max(...shapes)).toBeLessThanOrEqual(2.6)
    expect(all.filter(({ room, tallest }) => tallest > room)).toEqual([])
    // These are about a thousand boards, which takes long on a computer that is busy.
  }, 30_000)
  it('takes few columns, and is no higher than they are', () => {
    const { columns, room, tallest } = boardWith(usual, LAPTOP)
    expect(columns).toEqual([1, 1, 1, 1])
    // All of them are in the window, but for the shape it is a little higher.
    expect(tallest).toBeLessThan(546)
    expect(room - 546).toBeLessThan(40)
    // Twice as much is on a board that is higher, and not twice as wide.
    const busy = [write(16, 1), write(6, 5), write(6, 2, 1), write(16)]
    const more = boardWith(busy, LAPTOP)
    expect(more.columns).toEqual([1, 1, 1, 1])
    expect(more.room).toBe(more.tallest)
  })
  it('goes down to the foot of the window, if it is wide enough for that', () => {
    const quiet = [write(2), [], write(2), write(3)]
    expect(boardWith(quiet, PHONE).room).toBe(566)
    expect(boardWith(quiet, LAPTOP).room).toBe(546)
    const { room, filled } = boardWith(quiet, wallIn(820, 896, 380))
    expect(room).toBeLessThan(896)
    expect(filled).toBeCloseTo(1.4, 2)
  })
  it('has no column for a line or two', () => {
    // Shopping is longer than anything else, and there is room for it beside itself.
    for (const lines of [12, 13]) {
      const areas = [write(9), write(9), write(9), write(lines)]
      const { columns, room } = boardWith(areas, LAPTOP)
      expect(columns).toEqual([1, 1, 1, 1])
      expect(room).toBe(48 + lines * 44)
    }
    const { columns, room } = boardWith(
      [write(9), write(9), write(9), write(16)],
      LAPTOP,
    )
    expect(columns).toEqual([1, 1, 1, 2])
    expect(room).toBeLessThan(600)
  })
  it('leaves Goals in one column on a phone, with white on either side', () => {
    const goals = write(20, 5, 3)
    const { columns, room, filled, shape } = boardWith(
      [write(3), [], goals, write(3)],
      PHONE,
    )
    expect(columns).toEqual([1, 0, 1, 1])
    expect(room).toBe(goals.at(-1)!.bottom)
    expect(filled).toBeLessThan(1)
    expect(shape).toBeCloseTo(1.4, 5)
    // Until they would go on for far more than a screen.
    const [, , count] = boardWith([[], [], write(60), []], PHONE).columns
    expect(count).toBe(2)
  })
})
