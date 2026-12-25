import { bindings } from '../lib/bindings'
import type { Look } from '../lib/notebooks'
import { ALBUM, AlbumArtwork } from './album/artwork'
import { albumShape } from './album/cover'
import {
  cardArt,
  coverArt,
  handFont,
  pageArt,
  spineArt,
  type Stock,
} from './art'
import { scaleOf } from './bookcase'
import { paletteArt } from './bricks/palette'
import { Photos } from './bricks/photos'
import type { Picture, Renderer } from './renderer'

/**
 * Everything that is drawn on the things in the scene: the wood, the leather,
 * the card, every spine, and the cover and pages of the one book that opens.
 */
export class Pictures {
  /** Cloth is a plain colour, so whatever is bound in it looks that up here. */
  look: Look
  readonly wood: Picture
  readonly grain: Picture
  readonly card: Picture
  /** The colours of the bricks. */
  readonly tones: Picture
  readonly photos: Photos
  readonly album: AlbumArtwork
  private spines: { name: string; art: Picture }[]
  private renderer: Renderer
  private girth: number
  private cover: { key: string; art: Picture } | null = null
  private pages: { key: string; title: Picture; ruled: Picture } | null = null

  constructor(
    look: Look,
    renderer: Renderer,
    wood: HTMLImageElement,
    grain: HTMLImageElement,
  ) {
    this.look = look
    this.renderer = renderer
    this.wood = this.renderer.picture(wood, 'wood')
    this.grain = this.renderer.picture(grain, 'grain')
    this.card = this.renderer.picture(cardArt())
    this.tones = this.renderer.picture(paletteArt())
    this.photos = new Photos(renderer, this.tones, this.grain)
    this.album = new AlbumArtwork(renderer, this.photos)
    const { k, stout } = scaleOf(innerWidth, innerHeight)
    // A window that is still opening has no size. `dress` draws them once it has.
    this.girth = k ? stout / k : 1
    this.spines = this.row(look).map(({ name }, i) => this.spine(i, name))
  }

  /** The covers without the album's, which draws its own. */
  private row = ({ covers }: Look) => covers.slice(0, bindings.length)

  spineOf(index: number) {
    return index === ALBUM
      ? this.album.spine(this.look)
      : this.spines[index].art
  }

  private spine(i: number, name: string) {
    const drawn = spineArt(i, name, this.girth)
    return { name, art: this.renderer.picture(drawn, 'foil') }
  }

  /** Also when the screen has changed, and the books are no longer as thick. */
  dress(look: Look, girth = this.girth) {
    this.look = look
    const again = Math.abs(girth / this.girth - 1) > 0.03
    if (again) this.girth = girth
    this.row(look).forEach(({ name }, i) => {
      if (!again && this.spines[i].name === name) return
      this.renderer.drop(this.spines[i].art)
      this.spines[i] = this.spine(i, name)
    })
  }

  /** The cover and pages of one book, kept in case the same one opens next. */
  artwork(index: number, aspect: number, stock: Stock) {
    const { covers, hand, paper: sheet } = this.look
    const cover = covers[index]
    const key = [index, aspect.toFixed(2), cover.name, cover.plate].join('\n')
    const isAlbum = index === ALBUM
    if (!isAlbum && this.cover?.key !== key) {
      if (this.cover) this.renderer.drop(this.cover.art)
      this.cover = {
        key,
        art: this.renderer.picture(coverArt(index, cover, aspect), 'foil'),
      }
    }
    // Draw it again if the handwriting had not arrived the first time.
    const written = document.fonts.check('400 20px ' + handFont(hand))
    const paper =
      key + JSON.stringify([stock, cover.owner, hand, sheet, written])
    if (this.pages?.key !== paper) {
      if (this.pages) {
        this.renderer.drop(this.pages.title)
        this.renderer.drop(this.pages.ruled)
      }
      this.pages = {
        key: paper,
        title: this.renderer.picture(pageArt(aspect, stock, this.look, cover)),
        ruled: this.renderer.picture(pageArt(aspect, stock, this.look, null)),
      }
    }
    return {
      ...this.pages,
      cover: isAlbum
        ? this.album.cover(this.look, aspect, 'desk')
        : this.cover!.art,
      /** What the album has on it besides, as it stands on the shelf. */
      album: isAlbum && {
        cover: this.album.cover(this.look, albumShape, 'shelf'),
        photo: this.album.photo(),
      },
    }
  }
}
