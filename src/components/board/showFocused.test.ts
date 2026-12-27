import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bringLine } from './bringLine'
import { setMover } from './glide'
import type { Mover } from './mover'
import { givePen, showFocused } from './showFocused'

/** Where the board was when it was told to go to a line. */
let from: number[][]
vi.mock('./bringLine', () => ({ bringLine: vi.fn() }))
vi.mock('./overKeyboard', () => ({ makeRoom: vi.fn() }))

const hung = { zoom: 2, scale: 1 }
const board = {
  ...{ scrollLeft: 2400, scrollTop: 1800 },
  matches: (what: string) => what === '.board',
  scrollTo({ left, top }: { left: number; top: number }) {
    Object.assign(board, { scrollLeft: left, scrollTop: top })
  },
}
const select = { removeAllRanges: vi.fn() }
/** A line of the board, that the browser shows at once when it gets the pen. */
const line = {
  ...{ selectionStart: 3, selectionEnd: 5, setSelectionRange: vi.fn() },
  matches: () => true,
  closest: (what: string) =>
    what === 'dialog, .board-column'
      ? { matches: () => true }
      : what.includes('.board') && board,
  focus: vi.fn(() => {
    board.scrollLeft = 2858
    showFocused(line as unknown as Element)
  }),
}
const give = () => givePen(line as unknown as HTMLInputElement)

beforeEach(() => {
  from = []
  Object.assign(board, { scrollLeft: 2400, scrollTop: 1800 })
  vi.clearAllMocks()
  vi.mocked(bringLine).mockImplementation(
    () => void from.push([board.scrollLeft, board.scrollTop]),
  )
  vi.stubGlobal('getSelection', () => select)
})
afterEach(() => {
  setMover()
  vi.unstubAllGlobals()
})

it('takes a large board to a line from where it is, and not from where a browser has put it', () => {
  setMover({ ...hung } as Mover)
  give()
  expect(line.focus).toHaveBeenCalledExactlyOnceWith()
  expect(from).toEqual([[2400, 1800]])
  // The pen is where it was in the words.
  expect(select.removeAllRanges).toHaveBeenCalled()
  expect(line.setSelectionRange).toHaveBeenCalledWith(3, 5)
})
it('leaves it to the browser as ever on a board of its usual size', () => {
  setMover({ ...hung, zoom: 1 } as Mover)
  give()
  expect(from).toEqual([[2858, 1800]])
  expect(line.setSelectionRange).not.toHaveBeenCalled()
})
it('shows what the keyboard goes to, but nothing that a finger has pressed', () => {
  setMover({ ...hung } as Mover)
  showFocused(line as unknown as Element)
  expect(from).toHaveLength(1)
  const pressed = { ...line, matches: () => false }
  showFocused(pressed as unknown as Element)
  expect(from).toHaveLength(1)
})
