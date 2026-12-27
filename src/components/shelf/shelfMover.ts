import { Mover } from '../../lib/hands/mover'
import type { Stage } from '../../lib/hands/moving'
import { both, type Point, type Range } from '../../lib/hands/rest'
import type { Way } from '../../scene/gaze'
import type { ShelfScene } from '../../scene/library'
import { leastOf, rangeOf, type Edges } from './limits'

type Hand = ShelfScene['hand']
type Scene = Pick<ShelfScene, 'at' | 'hand' | 'hurry' | 'reach'>

/** Any smaller, and a finger is larger than a book. */
const SMALL = 0.55
/** Off by no more than this, somebody is as good as back at one of the usual places: so many
 * pixels, and such a part of the size. Nobody would call it anything else. */
const CLOSE = 32
const ALIKE = 0.1

/** The front of the shelves on the screen. A spot of it is so many pixels to the right of the
 * middle of the books, and down from there. */
class Front implements Stage<Edges> {
  zoom = 1
  private host: HTMLElement
  private hand: Hand

  constructor(host: HTMLElement, hand: Hand) {
    this.host = host
    this.hand = hand
  }
  ways(): [Edges, Edges] {
    const { clientWidth: wide, clientHeight: high } = this.host
    const { usual, whole } = this.hand.sides()
    return [
      {
        ...{ from: wide / 2, sight: wide },
        usual: [usual.left, usual.right],
        whole: [whole.left, whole.right],
      },
      {
        ...{ from: high / 2, sight: high },
        usual: [-usual.top, -usual.foot],
        whole: [-whole.top, -whole.foot],
      },
    ]
  }
  inView([x, y]: Point): Point {
    const { left, top } = this.host.getBoundingClientRect()
    return [x - left, y - top]
  }
  /** Nobody else moves it. */
  find() {
    return { is: [0, 0] as Point, slip: [0, 0] as Point }
  }
  enlarge(size: number) {
    this.zoom = size
  }
  show(_at: Point, [x, y]: Point, size: number, scale: number) {
    this.zoom = size
    this.hand.show({ x: x / size, y: -y / size, far: 1 / size / scale })
  }
}

/**
 * Has the shelves as large or as small as the reader likes, and anywhere, from the moment
 * that they make them so until they are back at one of the usual places. In between it
 * leaves them to `lookAround`.
 */
export class ShelfMover extends Mover<Edges> {
  /** Whether it has them right now. */
  isFree = false
  private hand: Hand
  private scene: Scene
  private isCovered: () => boolean

  constructor(host: HTMLElement, scene: Scene, isCovered: () => boolean) {
    super(new Front(host, scene.hand))
    this.hand = scene.hand
    this.scene = scene
    this.isCovered = isCovered
  }

  protected get isAway() {
    return this.hand.isAway() || this.isCovered()
  }
  protected wallOf(ways: [Edges, Edges], size: number): [Range, Range] {
    return both((i) => rangeOf(ways[i], size))
  }
  protected leastOf(ways: [Edges, Edges]) {
    return leastOf(ways, this.hand.besideBoard())
  }
  protected ask(step: FrameRequestCallback) {
    this.hand.next(step)
    return 1
  }
  protected drop() {
    this.hand.next()
  }

  /** Whether they are so small that a finger can't press what it means to. */
  get isSmall() {
    return this.isFree && this.zoom < SMALL
  }

  /** Takes them over from wherever they are right now, on their way or not. */
  find() {
    if (this.isFree) return super.find()
    const { x, y, far } = this.hand.seen()
    this.isFree = true
    this.size = 1 / far
    this.stage.enlarge(this.size)
    this.at = this.seen = this.shown = [x / far, -y / far]
    this.had = { at: this.at, size: this.size }
  }
  /** Leaves them where they are, and that large. */
  letBe() {
    this.leave()
    this.stand.rest()
    this.isFree = false
  }

  // On the way from the board nobody has them yet.
  hold(isPinched = false) {
    if (!this.isAway) super.hold(isPinched)
  }
  drag(by: Point) {
    if (this.isHeld) super.drag(by)
  }
  letGo(speed: Point) {
    if (this.isHeld) super.letGo(speed)
  }
  enlarge(by: number, spot: Point, slowly: number) {
    // Then it is a wish to be there, and what is left of it counts from there on.
    if (this.hand.isAway()) this.scene.hurry()
    super.enlarge(by, spot, slowly)
  }

  /** Goes to one of the usual places. Whoever has them larger than from there, or `as`
   * large, stays that close, and has what stands there in the middle. */
  goToPlace(way: Way, as = 0) {
    const { hand } = this
    const usual = hand.from(way)
    const size = Math.max(as, 1 / usual.far)
    const { x, y } = size === as ? hand.middleOf(way) : usual
    this.goTo([x * size, -y * size], size)
  }
  /** Which of the usual places they are as good as back at, if any. */
  nearly(): Way | undefined {
    const { hand, scene } = this
    const seen = hand.seen()
    const [aside] = scene.at()
    return scene
      .reach()
      .down.map((_, row): Way => [aside, row])
      .find((way) => {
        const usual = hand.from(way)
        return (
          Math.hypot(usual.x - seen.x, usual.y - seen.y) < CLOSE &&
          Math.abs(Math.log(usual.far / seen.far)) < ALIKE
        )
      })
  }
}
