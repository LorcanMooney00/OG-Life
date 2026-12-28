import type { Subject } from '../../lib/bricks/album'
import type { Look } from '../../lib/notebooks'
import { indexOf } from '../../lib/addresses'
import { spineArt } from '../art'
import type { Photos } from '../bricks/photos'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { albumCover, mounted } from './cover'

export const ALBUM = indexOf('album')

/**
 * What is drawn on the album: its spine, its cover, and the photo of the last week
 * in it. All of it is made when it is first in sight, which is seldom at once.
 */
export class AlbumArtwork {
  private renderer: Renderer
  private photos: Photos
  /** The last one of each part, and what it was made for. */
  private made = new Map<string, { like: string; picture: Picture }>()
  private subject?: Subject
  /** What tells that from another one. */
  private like = ''

  constructor(renderer: Renderer, photos: Photos) {
    this.renderer = renderer
    this.photos = photos
  }

  /** Which week is on the cover. */
  show(subject?: Subject) {
    this.subject = subject
    // Not each time that somebody asks for the photo, which is in every picture.
    this.like = subject ? JSON.stringify(subject) : ''
  }

  /** Keeps one of each `part`, for as long as it would come out the same. */
  private keep(part: string, like: string, make: () => Picture) {
    const kept = this.made.get(part)
    if (kept?.like === like) return kept.picture
    if (kept) this.renderer.drop(kept.picture)
    const picture = make()
    this.made.set(part, { like, picture })
    return picture
  }

  /** Its shape on the shelf is another one than on the desk. */
  cover({ covers }: Look, aspect: number, where: 'shelf' | 'desk') {
    const cover = covers[ALBUM]
    const like = [aspect.toFixed(2), cover.name, cover.plate, !!this.subject]
    return this.keep(where, like.join('\n'), () => {
      const drawn = albumCover(cover, ALBUM, aspect, !!this.subject)
      return this.renderer.picture(drawn, 'foil')
    })
  }

  spine({ covers }: Look) {
    const { name } = covers[ALBUM]
    return this.keep('spine', name, () =>
      this.renderer.picture(spineArt(ALBUM, name, 1), 'foil'),
    )
  }

  /** Whatever is on show must be drawn again after this, if it was new. */
  photo() {
    const { like, subject } = this
    if (!subject) return
    return this.keep('photo', like, () =>
      this.renderer.picture(mounted(this.photos.take(subject))),
    )
  }
}
