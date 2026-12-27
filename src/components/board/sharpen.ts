import { followMover } from './glide'
import { isAway, type Mover } from './mover'
import { both, type Point } from './rest'

/** What is a layer of its own, with one element that all of its writing is in. */
const LAYERS = '.board-column, .board-head'
/** While the board moves, its writing may be so many times larger or smaller than it was
 * painted. */
const NEAR = 1.4

/** How a layer is painted: so many times as large as usual, moved by so much to begin on a
 * dot, and with its writing beginning so far in it. */
type Paint = { size: number; by: Point; within: Point }
const AS_USUAL: Paint = { size: 1, by: [0, 0], within: [0, 0] }

const cornerOf = (el: Element): Point => {
  const { left, top } = el.getBoundingClientRect()
  return [left, top]
}
/** Only in there does a style go by the text size of an iPhone or a Mac. */
const isSafari = () => CSS.supports('font: -apple-system-body')
const isInSight = (el: Element) => {
  const { left, top, right, bottom } = el.getBoundingClientRect()
  return right > 0 && bottom > 0 && left < innerWidth && top < innerHeight
}
/** Browsers lay a page out in steps of so many to a pixel, or to a dot. */
const exact = (n: number) => Math.round(n * 64) / 64

/**
 * Whether nothing may move by itself in there for now. Safari makes a layer of whatever
 * does, and one of all the writing around it as well if that isn't painted as usual. So
 * for that long it would be a blurred picture again. See sharp.css as well.
 */
export const staysStill = (el: Element) =>
  isSafari() && !!el.querySelector('[data-painted]')

/**
 * How far a layer has to be moved to begin on a whole dot of the screen, across or down,
 * in pixels of the page. Between two dots its writing would be blurred. The browser has
 * put the board on a whole dot of the wall, `on` so many pixels in, and the layer on one of
 * the board, `at` so many: with all of that on a screen of so many `dots` to a pixel, and
 * `zoom` times as large, it begins anywhere.
 */
export function toDot(
  [on, at]: [on: number, at: number],
  zoom: number,
  dots: number,
  isHalfDown = false,
) {
  const [wall, board] = [on, at].map((n) => exact(n * dots))
  const hung = isHalfDown ? Math.ceil(wall - 0.5) : Math.round(wall)
  const begins = zoom * (hung + Math.round(board))
  return (Math.round(begins) - begins) / zoom / dots
}

/**
 * Has the writing painted as large as the reader has it, for it to be as sharp as ever
 * whenever the board is at rest. A browser paints a layer once, as large as it is laid
 * out. From then on that is a picture, which gets blurred when it is made larger, and
 * rough when it is made smaller. So what is in a layer is made as large as it is seen, and
 * the layer as much smaller: nothing is anywhere else, but it is painted anew like that.
 * At its usual size nothing at all is done to it.
 */
export function sharpen(view: HTMLElement, mover: Mover) {
  const room = view.querySelector('.board-room')!
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const layers = [...view.querySelectorAll<HTMLElement>(LAYERS)].map((el) => ({
    ...{ el, writing: el.firstElementChild as HTMLElement },
  }))
  type Layer = (typeof layers)[number]
  // The wall itself begins half a dot further out then, and only Safari remembers that.
  const isHalfDown = isSafari()
  /** Those that aren't painted as usual. */
  const painted = new Map<Layer, Paint>()
  /** How many times as large as usual that is. */
  let size = 1
  let frame = 0

  const paint = (layer: Layer, as: Paint) => {
    const { el, writing } = layer
    const [[x, y], [left, top]] = [as.by, as.within]
    el.style.transform = `translate(${x}px, ${y}px) scale(${1 / size})`
    writing.style.transform = `scale(${size})`
    writing.style.transformOrigin = `${-left}px ${-top}px`
    painted.set(layer, as)
  }
  const asUsual = (layer: Layer) => {
    const { el, writing } = layer
    delete el.dataset.painted
    el.style.transform = ''
    writing.style.transform = writing.style.transformOrigin = ''
    painted.delete(layer)
  }
  /** What is out of sight isn't painted at all, so this takes no time. */
  const leaveRest = () => {
    for (const layer of painted.keys())
      if (!isInSight(layer.writing)) asUsual(layer)
  }
  /** One after the other, as all of them would take longer than one picture. */
  const putBack = () => {
    cancelAnimationFrame(frame)
    size = 1
    leaveRest()
    const [layer] = painted.keys()
    if (!layer) return
    asUsual(layer)
    frame = requestAnimationFrame(putBack)
  }

  const rest = () => {
    if (isAway(view) || mover.isMoving) return
    if (mover.zoom === 1 && !painted.size) return
    cancelAnimationFrame(frame)
    size = mover.zoom
    if (size === 1) return painted.forEach((_, layer) => asUsual(layer))
    const shown = layers.filter(({ writing }) => writing.offsetWidth)
    for (const { el } of shown)
      el.dataset.painted = size > 1 ? 'larger' : 'smaller'
    const [wall, corner] = [room, board].map(cornerOf)
    // Where all of them are, before any of them is changed.
    const found = shown.map((layer) => {
      const [at, inside] = [layer.el, layer.writing].map(cornerOf)
      const was = painted.get(layer) ?? AS_USUAL
      const by = both((i) => {
        const on = (corner[i] - wall[i]) / size
        const from = (at[i] - corner[i]) / size - was.by[i]
        return toDot([on, from], size, devicePixelRatio, isHalfDown)
      })
      // It is still painted around where it began, and may begin elsewhere by now: an area
      // has a margin as soon as it has a second column. That is seen so much smaller.
      const within = both((i) => {
        const further = (inside[i] - at[i]) / size - was.within[i]
        return exact(was.within[i] + further * was.size)
      })
      return { layer, as: { size, by, within } }
    })
    for (const { layer, as } of found) paint(layer, as)
  }
  /** While it moves, the reader has it so many times as large as usual. */
  const moved = (zoom: number) => {
    if (!painted.size) return
    const by = zoom / size
    // Whoever makes it smaller gets to see more of it, and has no use for that so large.
    if (size > 1 && by < 1) leaveRest()
    // From here on it is a poor picture of what is written there.
    if (size > 1 ? by < 1 / NEAR : size < 1 && by > NEAR) putBack()
  }

  mover.onRest = rest
  const leave = followMover(() => moved(mover.zoom))
  // On the way to the bookcase and back the scene moves it, and comes closer to it.
  const walks = new MutationObserver(() => {
    if (!isAway(view)) rest()
    else if (painted.size)
      moved(board.getBoundingClientRect().width / board.offsetWidth)
  })
  walks.observe(board, { attributeFilter: ['style'] })
  const stage = view.closest('.book-stage')
  if (stage) walks.observe(stage, { attributeFilter: ['data-drawn'] })
  rest()
  return () => {
    cancelAnimationFrame(frame)
    walks.disconnect()
    leave()
  }
}
