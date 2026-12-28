import { Arrival } from './arrival'
import type { Room } from './bookcase'
import { QUARTER, rayOf, seesFrom, STRAIGHT_AHEAD, type Aim } from './eyes'
import type { Point } from './geometry'
import { standOf, type LastBoard } from './lastBoard'
import type { Renderer } from './renderer'
import { onWall } from './onWall'
import { HALF_TURNED } from './overall'
import { flat, folded, type Side } from './room/fold'
import { planOf, type Pens, type Plan } from './room/plan'
import { Route } from './route'
import { isInSight, isOn, isOnBox } from './sight'
import { hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
import { Turn } from './turn'
import { eyesFor, standing, wayTo, type Held, type Standing } from './walk'
import type { Ink } from './whiteboard/ink'
import { Inked } from './whiteboard/inked'

/** How the reader has the board on the screen, in front of it. Where it is and how large is
 * without the step back. */
export type Stand = Held & {
  /** How much smaller all of it is for a reader who has stepped back a little, and how
   * far down the middle is that it gets smaller towards. A keyboard moves that up. */
  scale: number
  middle: number
  /** How far from its left edge each pen lies. */
  pens: Pens
}

/** The page with the whiteboard, as far as the scene has to do with it. */
export type BoardPage = {
  /** What all of it is in, and the canvas under it. */
  stage: HTMLElement
  /** What is written on the board, which is moved as a whole. */
  writing: HTMLElement
  /** Waits until one can see the pictures that there are of it until it is drawn. */
  shown: () => Promise<void>
  /** Where the board is right now, for as long as it is there. */
  stand: () => Stand | undefined
  /** Has it stand still, as large as ever. */
  halt: () => void
  /** All that is written on it, for a picture of that. */
  read: () => Ink
  /** Tells of each picture in which the reader has moved it, until that is called. */
  follow: (moved: () => void) => () => void
}

/** How hard the bookcase is pulled after a board that has grown, to be high enough in about
 * half a second. */
const PULL = 14
/** A few pixels are no other line. */
const CLOSE = 4
/** Nobody moves the board any further than this from one picture to the next. */
const HAND = 120

/** Whoever looks into the corner is turned no further from the middle of it than this, also
 * once they look to one side by hand. */
const INTO_CORNER = QUARTER / 3

/** The writing is there for a board that is closer to the edge of the picture than this part
 * of a screen. */
const NEAR = 0.5
/** So far up all of it is over the edge of a screen that is so high. */
const outOfSight = ({ spot, zoom }: Held, height: number) =>
  Math.ceil(spot.height + height / zoom)

/**
 * The walls that the bookcase and the whiteboard hang on, and where the reader is. The scene
 * draws the board, and its page, which is the writing on it, goes along for as long as it is
 * open. After that the board hangs there as it was left.
 */
export class Wall extends Turn {
  place: 'books' | 'between' | 'board' = 'books'
  /** What is written on the board, for whoever sees it from the shelves. */
  readonly inked: Inked
  private renderer: Renderer
  private room?: Room
  private page?: BoardPage
  private last?: LastBoard
  private stand?: Stand
  private board?: Standing
  /** How large the bookcase is beside it, and how large it has to be for a board that is as
   * high as this one is now. */
  private growth = new Arrival()
  private due = 0
  /** How much higher its foot still is than that of the board, as a part of how high the
   * bookcase is in front of the books. */
  private lift = new Arrival()
  /** Whether the bookcase fills the screen, so that nobody can tell how large it is. */
  private isWithin = false
  /** Whether any of the room is in this picture. */
  private isAround = false
  /** Where everything in the room is. */
  plan?: Plan
  /** The way to it. */
  private route = new Route()
  /** What everything in the room was made for. */
  private arranged = ''
  private isSeen = true
  /** How far the writing is from its place at the most, in pixels. */
  private off = Infinity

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
  private get size() {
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
  private make() {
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

  /** The same for the room around the bookcase, for whoever has any of that in sight. And how
   * far they have to see for all of it to be there. */
  around(moved: Point) {
    const { plan, renderer, room, size } = this
    if (!plan || !room) return
    this.make()
    const { eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [x, , z] = eyesFor(moved, eye)
    // To the far end of the bookcase.
    const far = Math.hypot(Math.abs(x) + room.wide, z - room.rear)
    return { shift, until: seesFrom(far / eye) }
  }

  /** Which wall that spot is on, for whoever looks into the corner between both. From there
   * all of a wall counts as what hangs on it, as that is small under a finger. */
  private wallAt(shift: Point, spot: [number, number]): Side | undefined {
    const { plan, renderer } = this
    const { eye, turned } = renderer
    if (!plan || Math.abs(turned - HALF_TURNED) > INTO_CORNER) return
    const [x, , z] = eyesFor(shift, eye)
    const [across, , back] = rayOf(renderer, spot)
    const board = across > 0 ? (plan.corner - x) / across : Infinity
    const books = back < 0 ? (plan.wall - z) / back : Infinity
    return board < books ? 'board' : 'books'
  }

  /** Whether that spot of the screen is on the bookcase, for whoever sees it beside the
   * board and has it moved like that. */
  isOnBookcase(moved: Point, spot: [number, number]) {
    const { place, renderer, room, size } = this
    if (!room || place === 'books') return false
    const around = this.around(moved)
    if (!around) return false
    if (this.wallAt(around.shift, spot) === 'books') return true
    return isOn(renderer, hungIn(room, size), around.shift, spot)
  }

  /** The board, as a box that goes from one of its corners to another. */
  private box({ board, wall, corner }: Plan): [Point, Point] {
    const at = (across: number, up: number, back: number) =>
      folded({ corner, wall }, 'board', [across, up, back])
    return [
      at(board.left, board.foot, wall),
      at(board.right, board.top, board.front),
    ]
  }
  /** Whether that spot is on the board, for whoever sees that from in front of a small
   * bookcase and has it moved like that. */
  isOnBoard(moved: Point, spot: [number, number]) {
    const { isAround, place, plan, renderer, size } = this
    if (!plan || !isAround || place !== 'books') return false
    const shift = roomMoved(moved, renderer.eye, size)
    if (this.wallAt(shift, spot) === 'board') return true
    return isOnBox(renderer, ...this.box(plan), shift, spot)
  }

  /** Where somebody who looked straight at the board would have what is at that spot of the
   * screen. */
  straight(moved: Point, [left, top]: [number, number]): [number, number] {
    const { board, renderer, size, stand } = this
    if (!board || !stand || renderer.turned === QUARTER) return [left, top]
    const { eye } = renderer
    const eyes = eyesFor(roomMoved(moved, eye, size), eye)
    const ray = rayOf(renderer, [left, top])
    // From there it goes to the board, or to the other wall. None of the board is on that.
    const on = flat(board, 'board', eyes)
    const far = ray[0] > 0 ? (on[2] - board.plane) / ray[0] : Infinity
    const beside = ray[2] < 0 ? (on[0] - board.corner) / -ray[2] : Infinity
    const by = Math.min(far, beside)
    const { spot, zoom } = stand
    return [
      spot.left + (on[0] + by * ray[2] - board.left) * zoom,
      spot.top + (board.top - on[1] - by * ray[1]) * zoom,
    ]
  }

  /** Has the writing moved like that, and tells the page what the scene draws. */
  private lay(drawn: Wall['place'] | 'beside', moves = '') {
    const { stage, writing } = this.page!
    if (stage.dataset.drawn !== drawn) stage.dataset.drawn = drawn
    writing.style.transform = moves
  }
  /** What brings the writing to where the board is in the room, which is moved by `shift`.
   * That is `isNear`, or else it goes out of the way. */
  private broughtTo(shift: Point, isNear: boolean) {
    const { board, renderer, stand } = this
    // Along the board one goes away from the corner of the room.
    const { left, top, plane } = board!
    const corner = folded(board!, 'board', [left, top, plane])
    const at = corner.map((n, i) => n + shift[i]) as Point
    const { off, moves } = onWall(renderer, at, [0, 0, 1], stand!)
    this.off = off
    // Safari keeps all of the writing ready that it isn't sure to be out of sight, which it
    // never is of what is seen from the side.
    if (isNear) return moves
    return `translateY(${-outOfSight(stand!, renderer.height)}px)`
  }

  /**
   * Moves the writing to where the board is, with the bookcase moved like that. Says
   * whether any of that is in sight, and is told whether any of the room is.
   */
  follow(moved: Point, isAround = false) {
    const { inked, page, place, plan, stand, board, renderer, room, size } =
      this
    this.isAround = isAround
    inked.isOn = place === 'books'
    inked.isCovered = !!page
    if (!page || !stand || !board || !room || !plan) return true
    this.off = place === 'board' ? 0 : Infinity
    // Whoever looks along the shelves sees nothing but those. That goes on for minutes, so
    // nothing is worked out for a board that is out of sight.
    if (inked.isOn && !isAround) {
      this.lay('books')
      return (this.isWithin = this.isSeen = true)
    }
    const { width, height, eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [from, to] = this.box(plan).map(
      (at) => at.map((n, i) => n + shift[i]) as Point,
    )
    // From in front of a small bookcase one sees the near end of the board as well, with the
    // page on it until there is a picture of that.
    if (inked.isOn && !inked.ink) inked.write(page.read())
    const isBeside =
      inked.isOn && !inked.isThere && isInSight(renderer, from, to)
    const isAside = place === 'board' && renderer.turned !== QUARTER
    const isMoved = isBeside || isAside || place === 'between'
    const isNear = isMoved && isInSight(renderer, from, to, NEAR * width)
    this.lay(
      isBeside ? 'beside' : place,
      isMoved ? this.broughtTo(shift, isNear) : '',
    )
    const hung = hungIn(room, size)
    const isThere = (left: number) =>
      isOn(renderer, hung, shift, [left, height / 2])
    this.isWithin = isThere(0) && isThere(width)
    const { wide, foot, crown, rear, ahead } = hung
    const [x, y, z] = shift
    return (this.isSeen = isInSight(
      renderer,
      [x - wide, y + foot, z + rear],
      [x + wide, y + crown, z + ahead],
    ))
  }
}
