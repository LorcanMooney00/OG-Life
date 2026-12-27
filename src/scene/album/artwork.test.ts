import { expect, it, vi } from 'vitest'
import type { Subject } from '../../lib/bricks/album'
import type { Photos } from '../bricks/photos'
import type { Renderer } from '../renderer'
import { AlbumArtwork } from './artwork'

// Nothing is drawn here.
vi.mock('./cover', () => ({
  albumCover: () => 'cover',
  mounted: (photo: unknown) => photo,
}))
vi.mock('../art', () => ({ spineArt: () => 'spine' }))

const weekOf = (laid: number) =>
  ({ week: { lake: { laid } } }) as never as Subject

it('takes the photo of a week once, and gives it back for that of another', () => {
  const drop = vi.fn()
  const renderer = {
    ...{ drop, picture: (drawn: unknown) => ({ drawn }) },
  } as unknown as Renderer
  const take = vi.fn((subject: Subject) => subject)
  const artwork = new AlbumArtwork(renderer, { take } as unknown as Photos)
  expect(artwork.photo()).toBeUndefined()

  artwork.show(weekOf(0.5))
  const photo = artwork.photo()
  expect(artwork.photo()).toBe(photo)
  // The same week once more, as when the goals have been read again.
  artwork.show(weekOf(0.5))
  expect(artwork.photo()).toBe(photo)
  expect(take).toHaveBeenCalledTimes(1)
  expect(drop).not.toHaveBeenCalled()

  artwork.show(weekOf(1))
  expect(artwork.photo()).not.toBe(photo)
  expect(drop).toHaveBeenCalledExactlyOnceWith(photo)
})
