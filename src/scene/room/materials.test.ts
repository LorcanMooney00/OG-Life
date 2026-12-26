import { afterEach, expect, it, vi } from 'vitest'
import { image, plain } from '../image'
import { FILES, fetchMaterials } from './materials'

vi.mock('../image')
afterEach(() => vi.resetAllMocks())

it('has every picture of the room', () => {
  const there = Object.keys(import.meta.glob('/public/room/*.webp'))
  expect(there.sort()).toEqual(
    Object.keys(FILES)
      .map((name) => `/public/room/${name}.webp`)
      .sort(),
  )
})
it('takes the mean colour of one that does not come', async () => {
  const here = {} as HTMLImageElement
  const dot = {} as HTMLCanvasElement
  vi.mocked(image).mockImplementation((src) =>
    src.includes('oak') ? Promise.reject(new Error()) : Promise.resolve(here),
  )
  vi.mocked(plain).mockReturnValue(dot)
  const [plaster, oak] = await fetchMaterials()
  expect([plaster, oak]).toEqual([here, dot])
  expect(plain).toHaveBeenCalledExactlyOnceWith(FILES.oak)
})
