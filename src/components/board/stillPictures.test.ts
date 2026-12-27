import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import { rememberedUser } from '../../lib/supabaseClient'
import { image } from '../../scene/image'
import { unpackEarly } from './stillPictures'

vi.mock('../../lib/supabaseClient', () => ({ rememberedUser: vi.fn() }))
vi.mock('../../scene/image', () => ({ image: vi.fn() }))

const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync(
  new URL('../../books/board/still.css', import.meta.url),
  'utf8',
)
const all = (pattern: RegExp, text = css) =>
  Array.from(text.matchAll(pattern), ([, found]) => found)

/** What it unpacks for somebody who opens that address. */
function unpackedAt(address: string) {
  const { pathname, search } = new URL(address, 'http://localhost')
  vi.stubGlobal('location', { pathname, search })
  unpackEarly()
  return vi.mocked(image).mock.calls.splice(0).flat()
}

beforeEach(() => {
  vi.mocked(rememberedUser).mockReturnValue({ id: 'me' } as never)
  const remove = vi.fn()
  vi.stubGlobal('document', {
    createElement: () => ({ remove }),
    body: { append: vi.fn() },
  })
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: () => `url('/board/frame.webp'), url(/board/rails.webp)`,
  }))
})
afterAll(() => void vi.unstubAllGlobals())

it('unpacks the pictures if the app opens on the Overview', () => {
  const both = ['/board/frame.webp', '/board/rails.webp']
  for (const address of ['/app', '/app?screen=home', '/app?screen=gone'])
    expect(unpackedAt(address)).toEqual(both)
})
it('leaves them for later if something else comes first', () => {
  for (const address of ['/app?screen=notes', '/app/settings', '/login'])
    expect(unpackedAt(address)).toEqual([])
  vi.mocked(rememberedUser).mockReturnValue(null)
  expect(unpackedAt('/app')).toEqual([])
})

it('knows every picture of the room, by day and in the dark', () => {
  const [, list] = css.match(/--pictures:([^;]+)/)!
  const named = new Set(all(/(--[\w-]+): url\('\/board\//g))
  // Nobody sees the whole wall as soon as the app opens.
  const later = ['--field']
  expect([...all(/var\((.+?)\)/g, list), ...later].sort()).toEqual(
    [...named].sort(),
  )
  const there = Object.keys(import.meta.glob('/public/board/*.webp'))
  const asked = all(/url\('(.+?)'\)/g).map((file) => '/public' + file)
  expect(asked.sort()).toEqual(there.sort())
})
