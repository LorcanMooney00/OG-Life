import { Arrival } from './arrival'
import type { BoardPage, Stand } from './boardPage'
import type { Room } from './bookcase'
import { QUARTER, STRAIGHT_AHEAD, type Aim } from './eyes'
import type { Point } from './geometry'
import { standOf, type LastBoard } from './lastBoard'
import type { Renderer } from './renderer'
import { planOf, type Plan } from './room/plan'
import { Route } from './route'
import { hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
import { Turn } from './turn'
import { eyesFor, standing, wayTo, type Standing } from './walk'
import { Inked } from './whiteboard/inked'

/** How hard the bookcase is pulled after a board that has grown, to be high enough in about
 * half a second. */
const PULL = 14
/** A few pixels are no other line. */
const CLOSE = 4
/** Nobody moves the board any further than this from one picture to the next. */
const HAND = 120

/**
 * Where the bookcase and the whiteboard hang on their walls, and where the reader is on the
 * way from one to the other. Once its page is closed, the board hangs there as it was left.
 */
export class Hanging extends Turn {
  place: 'books' | 'between' | 'board' = 'books'
  /** What is written on the board, for whoever sees it from the shelves. */
  readonly inked: Inked
  protected renderer: Renderer
  protected room?: Room
  protected page?: BoardPage
  private last?: LastBoard
  protected stand?: Stand
  protected board?: Standing
  /** How large the bookcase is beside it, and how large it has to be for a board that is as
   * high as this one is now. */
  private growth = new Arrival()
  private due = 0
  /** How much higher its foot still is than that of the board, as a part of how high the
   * bookcase is in front of the books. */
  private lift = new Arrival()
  /** Whether the bookcase fills the screen, so that nobody can tell how large it is. */
  protected isWithin = false
  /** Whether any of the room is in this picture. */
  protected isAround = false
  /** Where everything in the room is. */
  plan?: Plan
  /** The way to it. */
  private route = new Route()
  /** What everything in the room was made for. */
  private arranged = ''
  protected isSeen = true
  /** How far the writing is from its place at the most, in pixels. */
  protected off = Infinity

  constructor(renderer: Renderer) {
    super()
    this.renderer = renderer
    this.inked = renderer.inked = new Inked(renderer)
  }

  get isHung() {
    return !!this.page
  }
  /** Whether the reader is still on the way to the board, so that a finger would lift
   * from another line than it pressed. */
  get isComing() {
    return this.place === 'between' && !!this.goal && this.off >= CLOSE
  }
  /** How far the reader has turned past the corner, from 0 to 1. That isn't how much of the
   * way is behind them, as most of a turn is done with the whole room in sight. */
  get turned() {
    return this.renderer.turned / QUARTER
  }
  /** How one sees all of the room at once, if there is one. */
  get whole() {
    return this.board?.whole
  }
  protected get size() {
    return this.growth.at
  }
  /** Whether the bookcase still grows after the board, or gets lower after it. */
  get isGrowing() {
    const { due, lift, place, size } = this
    return place === 'board' && (size !== due || lift.at !== 0)
  }

  /** The bookcase on it has another size, or other things stand on it. */
  furnish(room: Room) {
    this.room = room
    this.growth.rest(0)
    // The fairy lights, which shine on the wall as well, may be up or gone by now.
    this.arranged = ''
    this.arrange()
  }
  hang(page: BoardPage) {
    this.page = page
    // Whoever has seen it from the shelves isn't shown how any of it is written.
    if (this.inked.isThere) page.stage.dataset.seen = ''
    this.arrange()
  }
  /** Has the board hang there as it was left, while its page isn't open. */
  remember(last?: LastBoard) {
    this.last = last
    if (this.page) return
    this.inked.write(last?.ink)
    this.arrange()
  }
  /** The page with the board is closed. */
  clear() {
    if (!this.page) return
    const { stage, writing } = this.page
    writing.style.transform = ''
    delete stage.dataset.drawn
    delete stage.dataset.seen
    this.page = this.stand = this.board = undefined
    this.inked.write(this.last?.ink)
    this.rest(0)
    this.arrange()
  }

  rest(at: number) {
    super.rest(at)
    this.off = Infinity
    this.place = at === 1 ? 'board' : at ? 'between' : 'books'
  }
  go(to: number, how?: Parameters<Turn['go']>[1]) {
    if (this.place !== 'between' && this.at === to) return
    if (this.place === 'board') this.setOff()
    this.place = 'between'
    super.go(to, how)
  }
  /** From here on the board is moved with the room, and by nobody else. The way begins
   * at what the reader sees, also in the middle of a movement. */
  private setOff() {
    const { page } = this
    if (!page) return
    this.place = 'between'
    this.growth.rest(this.size)
    this.lift.rest(this.lift.at)
    page.halt()
    this.refresh()
  }
  step(ms: number) {
    const isOnTheWay = this.place === 'between'
    if (isOnTheWay) this.refresh()
    if (this.isGrowing) {
      this.growth.step(this.due, PULL, ms)
      this.lift.step(0, PULL, ms)
      this.arrange(true)
    }
    const { left } = this
    const isMoving = super.step(ms)
    if (isMoving) this.route.goOn(left, this.left)
    if (!isMoving && isOnTheWay) {
      this.rest(this.at)
      // The board may have grown on the way.
      this.arrange(true)
    }
    return isMoving || this.isGrowing
  }

  /** Looks where the board is by now. Says whether anything about it has changed. Unless
   * that `isSoft`, the bookcase is as high as goes with it at once. */
  refresh(isSoft = true) {
    const stand = this.page?.stand()
    if (!stand || JSON.stringify(stand) === JSON.stringify(this.stand))
      return false
    this.look(stand, isSoft)
    return true
  }

  /** Puts everything in its place again, as when it gets dark. */
  arrange(isSoft = false) {
    const { last, page, renderer, room } = this
    // A room that this device can't draw is better left out.
    const isThere = room && !renderer.lacksBoard
    const stand = page ? page.stand() : isThere && standOf(room.k, last)
    if (stand) this.look(stand, isSoft)
  }

  private look(stand: Stand, isSoft: boolean) {
    const { room, renderer, route, board: had, size: was, place } = this
    const before = this.stand
    if (!room) return
    const { width, height, eye } = renderer
    const { spot, scale, middle, pens } = stand
    // When a list on the board grows, the bookcase only does so at once while nobody sees
    // both of them. On the way it stays as it is, as the first lists may come then, and so it
    // does for whoever sets off with the room in sight. From in front of a small board one
    // sees it stay where it was, and go after that.
    this.due = sizeBeside(room, spot.height)
    const whole = room.crown - room.foot
    const stays = {
      books: this.isAround,
      between: !this.isWithin,
      board: isSoft && this.isSeen,
    }[place]
    if (!had || !was || !stays) {
      this.growth.rest(this.due)
      this.lift.rest(0)
    } else if (place === 'board')
      this.lift.at += (spot.height - had.height) / whole
    const bookcase = hungIn(room, this.size)
    const higher = this.lift.at * whole
    const board = standing(bookcase, [width, height, eye], stand, higher)
    this.stand = stand
    this.board = board
    const lie = Object.entries(pens).map(([pen, at]) => [pen, board.left + at])
    this.plan = planOf(bookcase, board, Object.fromEntries(lie))
    // Without the page nobody may ever see it, so it waits for that.
    if (this.page) this.make()

    const size = [width, height, eye]
    const way = wayTo(board, size)
    if (place === 'between' && had && was) {
      const hasGrown = had.width !== board.width || had.height !== board.height
      const [across, up] = (['x', 'y'] as const).map(
        (way) => board.page[way] - had.page[way],
      )
      // It goes along with the hand of a reader who moves it on the way.
      const by = Math.hypot(across, up) * stand.zoom
      // Nor any larger, or out of the corner.
      const isAlike =
        before?.zoom === stand.zoom &&
        before.overall?.part === stand.overall?.part
      if (!hasGrown && isAlike && this.at < 1 && by < HAND)
        return route.move(way)
      // Whatever comes on the board moves what was written there. Whoever has gone past
      // the bookcase stays in front of that, and before it is the bookcase that stays.
      const goes = hasGrown && !this.isSeen
      return route.change(
        ...([way, this.size / was] as const),
        goes ? [0, up, across] : [0, 0, 0],
      )
    }
    if (place !== 'board' || scale === 1) return route.begin(way)
    const { page } = board
    const far = page.far / scale
    const y = page.y + (middle - height / 2) * (far - page.far)
    route.begin(way, wayTo(board, size, { ...page, y, far }))
  }

  /** Makes everything in the room for how that is by now. */
  protected make() {
    const says = JSON.stringify(this.plan)
    if (says === this.arranged) return
    this.arranged = says
    this.renderer.arrange(this.plan!)
  }

  /** How the bookcase is moved for a reader who has gone that far from the shelves: across,
   * up, and back. `gazed` is the same before that, and `aim` how they look then. The renderer
   * is told how they look from there. */
  view(gazed: Point, aim: Aim = STRAIGHT_AHEAD): Point {
    const { at, board, renderer, route, size } = this
    const { width, height, eye } = renderer
    this.aim(aim)
    if (!at || !board) return gazed
    const from = { ...aim, at: eyesFor(roomMoved(gazed, eye, size), eye) }
    const pose = route.at(at, from, [width, height, eye])
    this.aim(pose)
    return shelfMoved(eyesFor(pose.at, eye), eye, size)
  }
  private aim({ turned, lens, aside, low }: Aim) {
    Object.assign(this.renderer, { turned, lens, aside, low })
  }
}
