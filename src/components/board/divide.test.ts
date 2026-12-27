import { describe, expect, it } from 'vitest'
import {
  divide,
  keepColumns,
  roomFor,
  tallnessOf,
  tallOf,
  under,
  type Row,
} from './divide'

/** Sections of so many lines each, with a heading, 20px apart. */
const write = (...sections: number[]) => {
  const rows: Row[] = []
  let top = 0
  const add = (tall: number, begins: Row['begins'], isHeading: boolean) => {
    rows.push({ top, bottom: top + tall, begins, isHeading })
    top += tall
  }
  for (const lines of sections) {
    if (top) top += 20
    add(48, 'section', true)
    for (let i = 0; i < lines; i++) add(44, 'row', false)
  }
  return rows
}
const talls = (rows: Row[], starts: number[]) =>
  starts.map((from, i) => tallOf(rows, from, starts[i + 1] ?? rows.length))

describe('an area of the board', () => {
  it('is one column if there is room for it', () => {
    expect(divide(write(4, 3), 500)).toEqual([0])
    expect(divide([], 500)).toEqual([])
  })
  it('goes on beside it with the next section, rather than within a list', () => {
    expect(divide(write(5, 6), 500)).toEqual([0, 6])
  })
  it('fills a column before it goes on beside it', () => {
    // Most of the first one would be empty without the start of the longer list.
    expect(divide(write(2, 9), 500)).toEqual([0, 10])
  })
  it('breaks a list only where there is no room left for it', () => {
    // As close as can be to one line too many: both of the other lists go on beside it.
    expect(divide(write(8, 5, 4), 399)).toEqual([0, 7, 15])
    for (let first = 1; first < 14; first++)
      for (let second = 1; second < 14; second++)
        for (let room = 380; room < 900; room += 40) {
          const rows = write(first, second, 4)
          const starts = divide(rows, room)
          for (const [i, tall] of talls(rows, starts).slice(0, -1).entries())
            // One line may go along, so that the last one isn't left by itself.
            if (rows[starts[i + 1]].begins === 'row')
              expect(room - tall).toBeLessThan(2 * 44)
        }
  })
  it('has a long list in as many columns as it takes, one after the other', () => {
    const rows = write(30)
    const starts = divide(rows, 506)
    expect(starts).toHaveLength(3)
    expect(starts[0]).toBe(0)
    for (const tall of talls(rows, starts))
      expect(tall).toBeLessThanOrEqual(506)
  })
  it('never leaves a heading at the foot, nor one line alone', () => {
    for (let lines = 1; lines < 25; lines++)
      for (let room = 200; room < 700; room += 30) {
        const rows = write(lines, 9)
        for (const start of divide(rows, room).slice(1))
          expect(rows[start - 1].isHeading).toBe(false)
      }
    const rows = write(11)
    expect(rows.length - divide(rows, 500)[1]).toBeGreaterThan(1)
  })
  it('leaves room beside the heading that a list goes on under', () => {
    // One more line than fits, once there is nothing beside the heading.
    const rows = write(21)
    expect(divide(rows, 500)).toHaveLength(2)
    for (const row of rows) if (row.begins === 'row') row.lead = 48
    const starts = divide(rows, 500)
    expect(starts).toHaveLength(3)
    for (const tall of talls(rows, starts))
      expect(tall).toBeLessThanOrEqual(500)
  })
  it('does not begin a column for one short line', () => {
    const rows = write(4, 4)
    rows.push({ top: 468, bottom: 512, begins: 'section', isHeading: false })
    expect(divide(rows, 500)).toEqual([0, 5])
  })
  it('has a column of its own for something that is too tall for any', () => {
    const rows = write(2)
    rows.push({ top: 136, bottom: 936, begins: 'section', isHeading: false })
    expect(divide(rows, 400)).toEqual([0, 3])
  })
})

it('has one list under another as if both had been written there', () => {
  expect(under(write(4, 2), write(7), 20)).toEqual(write(4, 2, 7))
  expect(under([], write(7), 20)).toEqual(write(7))
  expect(under(write(4), [], 20)).toEqual(write(4))
})

describe('the height of the board', () => {
  it('goes down with Goals, which do not go on beside before that is too far', () => {
    const phone: [number, number, number] = [616, 1042, 1894]
    const columnsOf = (...goals: number[]) => {
      const rows = write(...goals)
      const [from, most] = roomFor(rows, phone)
      const room = tallnessOf([rows, write(24)], from, most)
      return divide(rows, room).length
    }
    expect(columnsOf(5, 3, 2)).toBe(1)
    expect(columnsOf(12, 8, 6)).toBe(1)
    expect(columnsOf(30, 20)).toBe(2)
    // A list that is shorter than that changes nothing, and neither does none at all.
    expect(roomFor(write(4), phone)).toEqual([616, 1042])
    expect(roomFor([], phone)).toEqual([616, 1042])
    // On a wide screen all of it is as tall as the window.
    expect(roomFor(write(20), [616, 616, 616])).toEqual([616, 616])
  })
  it('is what there is room for', () => {
    expect(tallnessOf([write(4), write(3, 2)], 576, 990)).toBe(576)
  })
  it('is only more if that saves a column, and no more than it takes', () => {
    const rows = write(13)
    expect(tallnessOf([rows, write(2)], 576, 990)).toBe(48 + 13 * 44)
    expect(tallnessOf([rows], 576, 576)).toBe(576)
  })
  it('is found in a window of any height, also an odd one', () => {
    const rows = write(13)
    const tall = 48 + 13 * 44
    for (const most of [tall, tall + 0.5, tall + 1, tall + 1.5])
      expect(tallnessOf([rows], 576, most)).toBe(tall)
    expect(tallnessOf([rows], 576, tall - 0.5)).toBe(576)
  })
})

describe('the columns while somebody is there', () => {
  it('stay, whatever goes', () => {
    // The first line of the second column went.
    expect(keepColumns([0, 0, 0, 1, 1], 2)).toEqual([0, 3])
  })
  it('keep their places, also beside one that nothing is left in', () => {
    expect(keepColumns([0, 0, 2, 2], 3)).toEqual([0, 2, 2])
    expect(keepColumns([1, 1, 2], 3)).toEqual([0, 0, 2])
    expect(keepColumns([0, 0], 3)).toEqual([0, 2, 2])
    expect(keepColumns([], 2)).toEqual([0, 0])
  })
  it('take what is new where it comes', () => {
    expect(keepColumns([0, 0, undefined, 1, 1, undefined], 2)).toEqual([0, 3])
    expect(keepColumns([undefined, 0, 1], 2)).toEqual([0, 2])
    expect(keepColumns([0, 0, undefined, 2], 3)).toEqual([0, 3, 3])
  })
  it('do not follow a line that has another place in the list by now', () => {
    expect(keepColumns([2, 0, 0, 1, 1, 2], 3)).toEqual([0, 3, 5])
    expect(keepColumns([0, 0, 1, 1, 0], 2)).toEqual([0, 2])
  })
})
