import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearCache, clearOtherCaches } from '../../lib/deviceCache'
import { hangLast, keepBoard } from './keepBoard'

const { dressBoard, ink, session } = vi.hoisted(() => ({
  dressBoard: vi.fn(),
  ink: { photo: undefined as { address: string } | undefined },
  session: { id: 'me' as string | undefined },
}))
vi.mock('../../scene/library', () => ({ dressBoard }))
vi.mock('../../lib/supabaseClient', () => ({
  rememberedUser: () => (session.id ? session : null),
}))
vi.mock('./ink/readInk', () => ({ readInk: () => ink }))
vi.mock('./glide', () => ({
  placeOf: () => ({
    spot: { left: -600, top: 60, width: 1633, height: 697 },
    pens: { blue: 500 },
  }),
}))

const last = {
  ...{ size: [1633, 697], screen: [393, 852], above: 132 },
  pens: { blue: 500 },
  ink,
}
const view = { querySelector: () => null } as unknown as HTMLElement
let saved: Record<string, string>

beforeEach(() => {
  session.id = 'me'
  dressBoard.mockClear()
  saved = Object.defineProperties({} as typeof saved, {
    getItem: { value: (name: string) => saved[name] ?? null },
    setItem: { value: (name: string, to: string) => (saved[name] = to) },
    removeItem: { value: (name: string) => delete saved[name] },
  })
  vi.stubGlobal('localStorage', saved)
  vi.stubGlobal('innerWidth', 393)
  vi.stubGlobal('innerHeight', 852)
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '132px' }))
})
afterEach(() => vi.unstubAllGlobals())

it('hangs there as this person left it, also the next time', () => {
  keepBoard('me', view)
  expect(dressBoard).toHaveBeenLastCalledWith(last)
  const stop = hangLast('me')
  expect(dressBoard).toHaveBeenLastCalledWith(last)
  stop()
  expect(dressBoard).toHaveBeenLastCalledWith()
})

it('is of nobody else', () => {
  keepBoard('me', view)
  hangLast('you')
  expect(dressBoard).toHaveBeenLastCalledWith(undefined)
})

it('is gone with the rest of what is kept here for them', () => {
  keepBoard('me', view)
  expect(Object.keys(saved)).toHaveLength(1)
  clearOtherCaches('me')
  expect(Object.keys(saved)).toHaveLength(1)
  clearCache('me')
  expect(saved).toEqual({})
  keepBoard('me', view)
  clearOtherCaches('you')
  expect(saved).toEqual({})
})

it('has the photo that they have on it now, and keeps none twice', () => {
  const [own, ours] = ['data:image/jpeg;base64,abcd', '/wall/dusk.webp']
  ink.photo = { address: own }
  keepBoard('me', view)
  expect(dressBoard).toHaveBeenLastCalledWith(last)
  expect(Object.values(saved).join()).not.toContain(own)
  hangLast('me', own)
  expect(dressBoard.mock.lastCall![0].ink.photo).toEqual({ address: own })
  ink.photo = { address: ours }
  keepBoard('me', view)
  hangLast('me')
  expect(dressBoard.mock.lastCall![0].ink.photo).toEqual({ address: ours })
  ink.photo = undefined
})

it.each([undefined, 'you'])(
  'is not kept once they have signed out, and %s is here',
  (id) => {
    session.id = id
    // The page only closes after that.
    keepBoard('me', view)
    expect(saved).toEqual({})
    expect(dressBoard).not.toHaveBeenCalled()
  },
)
