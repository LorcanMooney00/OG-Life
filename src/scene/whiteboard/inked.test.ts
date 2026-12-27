import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FRAME, hangBoard } from '../forTests'
import type { Point } from '../geometry'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
import type { Block } from '../room/plan'
import type { Ink } from './ink'
import { Inked } from './inked'

const { drawInk } = vi.hoisted(() => ({ drawInk: vi.fn() }))
vi.mock('./drawInk', () => ({ drawInk }))

const says = (text: string): Ink => ({
  ...{ size: [1633, 697], letters: ['16px serif'], outlines: [], strokes: [] },
  words: [[text, 20, 40, 0, 'black', 1]],
})
const board = { left: 0, right: 1633, top: 700, foot: 3 } as Block

let now = 0
beforeEach(() => {
  now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  // The plan of the room asks whether it is dark.
  vi.stubGlobal('document', { documentElement: { dataset: {} } })
  drawInk.mockReset().mockImplementation(async () => ({}))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** What the enamel has to do with the writing, on a chip that only takes note of it. */
function onEnamel(inked: Inked, renderer: object) {
  const seen = { clear: 0 }
  const gl = {
    pixelStorei: () => {},
    uniform1f: (_: string, clear: number) => (seen.clear = clear),
    uniform4f: () => {},
  }
  const drop = vi.fn()
  const picture = () => ({ texture: {} })
  Object.assign(renderer, { stage: { gl, texture: () => {} }, picture, drop })
  const program = { at: (name: string) => name } as unknown as Program
  /** Draws the room once more. Says how much of the writing one sees there. */
  async function paint(isDark = false) {
    now += FRAME
    inked.show(program, board, isDark)
    // It may have been drawn by then.
    await new Promise((done) => setTimeout(done))
    return seen.clear
  }
  return { drop, paint }
}
function setUp() {
  const renderer = {} as Renderer
  const inked = new Inked(renderer)
  inked.write(says('Milk'))
  inked.isOn = true
  return { inked, ...onEnamel(inked, renderer) }
}

describe('what is written on the board, from the shelves', () => {
  it('is only drawn for somebody who sees the room, and once for that', async () => {
    const { inked, paint } = setUp()
    expect(drawInk).not.toHaveBeenCalled()
    for (let i = 0; i < 40; i++) await paint()
    expect(drawInk).toHaveBeenCalledTimes(1)
    // The same list comes when the page is closed.
    inked.write(says('Milk'))
    expect(await paint()).toBe(1)
    expect(drawInk).toHaveBeenCalledTimes(1)
  })

  it('comes up slowly on an empty board', async () => {
    const { inked, paint } = setUp()
    expect([await paint(), inked.isThere]).toEqual([0, false])
    let had = 0
    let pictures = 0
    while (!inked.isThere) {
      const clear = await paint()
      expect(clear - had).toBeLessThan(0.15)
      had = clear
      pictures++
    }
    expect(had).toBe(1)
    expect(pictures).toBeGreaterThan(10)
  })

  it('comes at once under the page that says the same', async () => {
    const { inked, paint } = setUp()
    inked.isCovered = true
    await paint()
    expect([await paint(), inked.isThere]).toEqual([1, true])
  })

  it('stays until the page is there, and leaves nothing behind', async () => {
    const { drop, inked, paint } = setUp()
    while (!inked.isThere) await paint()
    inked.isOn = false
    // A browser needs some time to paint the page.
    for (let ms = 0; ms < 140; ms += FRAME) expect(await paint()).toBe(1)
    for (let ms = 0; ms < 240; ms += FRAME) await paint()
    expect(await paint()).toBe(0)
    expect(drop).toHaveBeenCalledTimes(1)
    expect(inked.ink).toBeUndefined()
  })

  it('is left out where there is no memory for it', async () => {
    drawInk.mockRejectedValue(new Error('no canvas'))
    const { inked, paint } = setUp()
    inked.isCovered = true
    for (let i = 0; i < 5; i++) expect(await paint()).toBe(0)
    expect(inked.isThere).toBe(false)
    expect(drawInk).toHaveBeenCalledTimes(1)
  })

  it('is drawn with the other pens in the evening', async () => {
    const { drop, inked, paint } = setUp()
    while (!inked.isThere) await paint()
    await paint(true)
    expect(drop).toHaveBeenCalledTimes(1)
    expect(drawInk.mock.calls.map(([, isDark]) => isDark)).toEqual([
      ...[false, true],
    ])
  })
})

describe('the page of the board', () => {
  /** Somebody who has the shelves so small that they see the board as well. */
  function setUpFar() {
    const set = hangBoard('phone')
    const { gazed, page, renderer, stage, wall } = set
    const read = vi.fn(() => says('Bread'))
    Object.assign(page, { read })
    const far = [gazed[0] - 900, gazed[1], -3 * renderer.eye] as Point
    const look = () => {
      wall.follow(far, true)
      return stage.dataset.drawn
    }
    const enamel = onEnamel(wall.inked, renderer)
    return { ...set, ...enamel, look, read }
  }

  it('lies on it from the shelves, until there is a picture of it', async () => {
    const { look, page, paint, read, wall } = setUpFar()
    wall.hang(page)
    expect(look()).toBe('beside')
    await paint()
    expect(look()).toBe('beside')
    await paint()
    expect(look()).toBe('books')
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('knows whether they have seen the writing before', async () => {
    const { look, page, paint, stage, wall } = setUpFar()
    wall.hang(page)
    expect(stage.dataset.seen).toBeUndefined()
    look()
    await paint()
    await paint()
    wall.remember({
      ...{ size: [1633, 697], screen: [393, 852], above: 132, pens: {} },
      ink: says('Bread'),
    })
    wall.clear()
    wall.hang(page)
    expect(stage.dataset.seen).toBe('')
    wall.clear()
    expect(stage.dataset).toEqual({})
  })
})
