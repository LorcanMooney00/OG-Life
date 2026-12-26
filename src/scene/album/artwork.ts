import type { Subject } from '../../lib/bricks/album'
import type { Look } from '../../lib/notebooks'
import { indexOf } from '../../lib/addresses'
import { spineArt } from '../art'
import type { Photos } from '../bricks/photos'
import type { Picture, Renderer } from '../renderer'
import { albumCover, mounted } from './cover'

export const ALBUM = indexOf('album')

/**
 * What is drawn on the album: its spine, its cover, and the photo of the last week
 * in it. All of it is made when it is first in sight, which is seldom at once.
 */
export class AlbumArtwork {
  private renderer: Renderer
  private photos: Photos
  private made = new Map<string, Picture>()
  private subject?: Subject

  constructor(renderer: Renderer, photos: Photos) {
    this.renderer = renderer
    this.photos = photos
  }

  /** Which week is on the cover. */
  show(subject?: Subject) {
    this.subject = subject
  }

  /** Keeps one of each `part`, for as long as it would come out the same. */
  private keep(part: string, like: string, make: () => Picture) {
    const key = part + '\n' + like
    const kept = this.made.get(key)
    if (kept) return kept
    for (const [old, picture] of this.made)
      if (old.startsWith(part + '\n')) {
        this.renderer.drop(picture)
        this.made.delete(old)
      }
    const picture = make()
    this.made.set(key, picture)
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
    const { subject } = this
    if (!subject) return
    return this.keep('photo', JSON.stringify(subject), () =>
      this.renderer.picture(mounted(this.photos.take(subject))),
    )
  }
}
