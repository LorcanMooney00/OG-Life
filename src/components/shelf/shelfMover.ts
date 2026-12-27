import { Mover } from '../../lib/hands/mover'
import type { Stage } from '../../lib/hands/moving'
import { both, type Point, type Range } from '../../lib/hands/rest'
import type { Way } from '../../scene/gaze'
import type { ShelfScene } from '../../scene/library'
import { DEEPER, lookFrom, narrowed, partOf } from '../../lib/hands/overall'
import { centreOf, leastOf, rangeOf, type Edges } from './limits'

type Hand = ShelfScene['hand']
type Scene = Pick<ShelfScene, 'at' | 'hand' | 'hurry' | 'reach'>

/** Any smaller, and a finger is larger than a book. */
const SMALL = 0.55
/** Whoever has them as large as this sees nothing beside them. */
const USUAL = 0.8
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
  /** How small they are as a whole, from right in front of them. */
  leastOf(ways: [Edges, Edges]) {
    return leastOf(ways, this.hand.besideBoard())
  }
  /** How much of the room one sees who has them that small. Without a board there is none. */
  partOf(ways: [Edges, Edges], size: number) {
    if (size >= USUAL || this.hand.besideBoard() === undefined) return 0
    return partOf(size, this.leastOf(ways))
  }
  show(_at: Point, [x, y]: Point, size: number, scale: number) {
    this.zoom = size
    const view = { x: x / size, y: -y / size, far: 1 / size / scale }
    const ways = this.ways()
    const part = this.partOf(ways, size)
    if (!part) return this.hand.show(view)
    const sight = both((i) => ways[i].sight)
    const look = lookFrom([x, y], centreOf(ways, size), sight)
    this.hand.show({ ...view, overall: { part, look } })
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
  private front: Front
  private host: HTMLElement
  private hand: Hand
  private scene: Scene
  private isCovered: () => boolean
  /** Turns to the board, which one sees beside small ones. */
  turn = () => {}

  constructor(host: HTMLElement, scene: Scene, isCovered: () => boolean) {
    const front = new Front(host, scene.hand)
    super(front)
    this.front = front
    this.host = host
    this.hand = scene.hand
    this.scene = scene
    this.isCovered = isCovered
  }

  protected get isAway() {
    return this.hand.isAway() || this.isCovered()
  }
  protected wallOf(ways: [Edges, Edges], size: number): [Range, Range] {
    const part = this.partOf(ways, size)
    const centre = centreOf(ways, size)
    const sight = both((i) => ways[i].sight)
    return both((i) =>
      narrowed(rangeOf(ways[i], size), part, centre[i], sight, i),
    )
  }
  protected leastOf(ways: [Edges, Edges]) {
    const isRoom = this.hand.besideBoard() !== undefined
    return this.front.leastOf(ways) / (isRoom ? DEEPER : 1)
  }
  protected partOf(ways: [Edges, Edges], size: number) {
    return this.front.partOf(ways, size)
  }
  protected centreOf(ways: [Edges, Edges], size: number) {
    return centreOf(ways, size)
  }
  protected straight([x, y]: Point): Point {
    const { left, top } = this.host.getBoundingClientRect()
    const to = this.hand.straight([x - left, y - top])
    return [to[0] + left, to[1] + top]
  }
  protected isOther(spot: Point) {
    return this.hand.isOnBoard(spot)
  }
  protected goAcross() {
    this.turn()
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
