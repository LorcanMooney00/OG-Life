import type { Look } from '../lib/notebooks'
import {
  cardArt,
  coverArt,
  handFont,
  pageArt,
  spineArt,
  type Stock,
} from './art'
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
  readonly spines: { name: string; art: Picture }[]
  private renderer: Renderer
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
    this.spines = look.covers.map(({ name }, i) => ({
      name,
      art: this.renderer.picture(spineArt(i, name), 'foil'),
    }))
  }

  dress(look: Look) {
    this.look = look
    look.covers.forEach(({ name }, i) => {
      if (this.spines[i].name === name) return
      this.renderer.drop(this.spines[i].art)
      this.spines[i] = {
        name,
        art: this.renderer.picture(spineArt(i, name), 'foil'),
      }
    })
  }

  /** The cover and pages of one book, kept in case the same one opens next. */
  artwork(index: number, aspect: number, stock: Stock) {
    const { covers, hand, paper: sheet } = this.look
    const cover = covers[index]
    const key = [index, aspect.toFixed(2), cover.name, cover.plate].join('\n')
    if (this.cover?.key !== key) {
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
    return { cover: this.cover.art, ...this.pages }
  }
}
