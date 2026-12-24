import { describe, expect, it } from 'vitest'
import { changesBetween, pair } from './changes'
import { linesOf } from './lines'

const places = (was: string, now: string) => pair(linesOf(was), linesOf(now))
const plain = (text: string) => ({ kind: 'plain', text })

describe('finding the lines of a page again', () => {
  it('keeps each line, whatever comes between', () => {
    expect(places('a\nb\nc', 'a\nx\nb\nc')).toEqual([0, 2, 3])
    expect(places('a\nb\nc', 'c')).toEqual([-1, -1, 0])
    expect(places('', 'milk')).toEqual([-1])
    expect(places('milk', '')).toEqual([-1])
  })
  it('knows a line by its words and not by its box', () =>
    expect(places('☐ milk\n# eggs', '☑ milk\neggs')).toEqual([0, 1]))
  it('takes the first of two that are the same', () => {
    expect(places('milk\nmilk', 'milk')).toEqual([0, -1])
    expect(places('milk', 'milk\nmilk')).toEqual([0])
  })
  it('would rather keep words than empty lines', () =>
    expect(places('\n\nmilk', 'milk\n\n')).toEqual([-1, -1, 0]))
  it('keeps the order, so what was moved is gone from where it was', () =>
    expect(places('milk\neggs\nbread', 'eggs\nbread\nmilk')).toEqual([
      -1, 0, 1,
    ]))

  it.each([
    ['a word more', 'Milk', 'Milk 2 litres'],
    ['a short word with more after it', 'Tea', 'Tea bags'],
    ['another word', 'Leave by 10 on Saturday', 'Leave by 9 on Saturday'],
    ['a name before it', 'Plan A', 'Sam: Plan A'],
    [
      'a long one with a word changed here and there',
      'Hallway paint is Skimming Stone, the skirting is Strong White. Half a tin of each is under the stairs.',
      'The hallway paint is Skimming Stone, the doors are Strong White. Half a tin of each is up in the attic.',
    ],
  ])('knows a line with %s', (_, was, now) => {
    expect(places(`x\n${was}\ny`, `x\n${now}\ny`)).toEqual([0, 1, 2])
    expect(places(`x\n${now}\ny`, `x\n${was}\ny`)).toEqual([0, 1, 2])
  })
  it.each([
    ['rice', 'prices'],
    ['Ham', 'Shampoo'],
    ['Dentist on Monday', 'Bread'],
    ['Ring the vet about Biscuit', 'Ask Priya about the train to Cork'],
  ])('does not take %j for %j', (was, now) =>
    expect(places(was, now)).toEqual([-1]),
  )
})

describe('telling what was done to a page', () => {
  it('tells what was added, changed and rubbed out, and where that was', () =>
    expect(
      changesBetween(
        'Milk\nLeave by 10 on Saturday\nEggs\nCoffee',
        'Milk 2l\nLeave by 9 on Saturday\nBread\nCoffee',
      ),
    ).toEqual({
      added: [2],
      changed: [0, 1],
      gone: [{ line: plain('Eggs'), before: 2 }],
    }))
  it('does not tell of ticks, moved lines, empty lines and spaces', () => {
    for (const [was, now] of [
      ['☐ a\n☐ b', '☑ a\n☐ b'],
      ['one\ntwo\nthree', 'three \none\ntwo'],
      ['one\ntwo', 'one\n\n☐ \ntwo '],
      ['# one', 'one'],
    ])
      expect(changesBetween(was, now)).toEqual({
        added: [],
        changed: [],
        gone: [],
      })
  })
  it('tells of a line that is written once more, and of one of two that goes', () => {
    const [once, twice] = ['☑ Dune\n☐ Heat', '☑ Dune\n☐ Heat\n☐ Dune']
    expect(changesBetween(once, twice)).toEqual({
      added: [2],
      changed: [],
      gone: [],
    })
    expect(changesBetween(twice, once)).toEqual({
      added: [],
      changed: [],
      gone: [{ line: { kind: 'open', text: 'Dune' }, before: 2 }],
    })
  })
  it('knows a line that was moved from the same one written once more', () =>
    expect(
      changesBetween('one\ntwo\nthree', 'three\none\ntwo\nthree '),
    ).toEqual({ added: [0], changed: [], gone: [] }))
  it('puts what is gone from the start and the end where it stood', () =>
    expect(changesBetween('Milk\nTea\nEggs', 'Tea').gone).toEqual([
      { line: plain('Milk'), before: 0 },
      { line: plain('Eggs'), before: 1 },
    ]))
  it('tells of everything on a page that is new', () =>
    expect(changesBetween('', '☐ Milk\n\nEggs')).toEqual({
      added: [0, 2],
      changed: [],
      gone: [],
    }))
})
