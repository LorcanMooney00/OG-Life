import { divide, keepColumns, tallOf, under } from './divide'
import { cornerOf } from './place'
import type { Box } from './rest'
import { rowsOf, type Written } from './rowsOf'
import { shapeOf, type Wall } from './shape'

/** What the board is divided into, from left to right. Goals are always there, in the
 * middle, and what matters most today is right beside them. */
const AREAS = ['soon', 'today', 'goals', 'shopping'] as const
export type Area = (typeof AREAS)[number]

/** A column of an area, `nth` counted from 0, and where it is in the room. */
export type Column = Box & { area: Area; nth: number; rows: Written[] }

/** Whether the reader comes to the board only now, or is there, and has seen what is
 * where. Nothing moves away by itself then. */
export type Mood = 'opening' | 'busy'

/** Below this there is room for a few lines only, as on a phone on its side. */
const LOW = 380
/** On a phone Goals stay in one column until it is this much longer than the screen, in
 * screens. */
const GOALS_FURTHER = 1.5
export const PHONE = 681
/** The frame is so much wider and higher than the board is on the page. */
const FRAME = 12

const pixels = (words: string) => parseFloat(words) || 0
/** Without the room that is left over it at the top of a column. */
const heightOf = (el: HTMLElement) => el.offsetHeight - el.clientTop
/** Holds the place of a column that nothing is left in, before what comes after it. */
const gap = (nth: number) => {
  const el = document.createElement('i')
  el.dataset.gap = ''
  el.toggleAttribute('data-starts', nth > 0)
  return el
}

/**
 * Lays out what is written on the board in columns that go down as far as the shape of a
 * real board lets them. A list that is too long goes on in the next column, and is still
 * one list on the page.
 */
export class Areas {
  private view: HTMLElement
  private surface: HTMLElement
  private areas: HTMLElement[]
  /** Which column of its area each row is in, and how tall it was. */
  private had = new Map<HTMLElement, { nth: number; height: number }>()
  /** The same for what is written in a row that has gone. Undo brings back another. */
  private gone = new Map<string, number>()
  private written: Written[][] = []
  /** The row that each column of each area begins with. */
  private starts: number[][] = []
  /** Whether what comes later is under what there is today, and not further left. */
  private isUnder = true
  private size = ''
  /** How much further than the window it went down when it was last arranged anew. */
  private further = 0
  private isWanting = false

  constructor(view: HTMLElement) {
    this.view = view
    this.surface = view.querySelector('.board-surface')!
    this.areas = AREAS.map((area) =>
      this.surface.querySelector(`[data-area='${area}']`)!,
    )
  }

  private read = () =>
    this.areas.map((area) => (area.offsetWidth ? rowsOf(area) : []))

  /** How much of the wall there is for the board, and what it has around the writing. */
  private wall(): Wall {
    const { view, surface, areas } = this
    const board = surface.parentElement!
    const room = getComputedStyle(board.parentElement!)
    const edge = getComputedStyle(surface)
    const around =
      board.offsetHeight -
      surface.offsetHeight +
      pixels(edge.paddingTop) +
      pixels(edge.paddingBottom)
    const high =
      view.clientHeight - pixels(room.paddingTop) - pixels(room.paddingBottom)
    const wide =
      view.clientWidth - pixels(room.paddingLeft) - pixels(room.paddingRight)
    const least = Math.max(LOW, Math.floor(high - around))
    const { clientWidth, clientHeight } = view.parentElement!
    const isPhone = clientWidth < PHONE
    const goals = areas[AREAS.indexOf('goals')].firstElementChild as HTMLElement
    const between = pixels(edge.columnGap)
    const sides = pixels(edge.paddingLeft) + pixels(edge.paddingRight)
    return {
      least,
      furthest: isPhone ? least + GOALS_FURTHER * clientHeight : least,
      around: around + FRAME,
      apart: this.apart(),
      widthOf: (columns) =>
        FRAME +
        Math.max(
          wide,
          columns * (goals.offsetWidth + between) - between + sides,
        ),
    }
  }

  /** How tall everything is, one below the other, and the shape of the board with that. */
  private look() {
    const written = this.read()
    const wall = this.wall()
    return { written, least: wall.least, ...shapeOf(written, wall) }
  }

  /**
   * Divides it again if anything has changed. While somebody is there, every row stays in
   * its column, every column in its place, and the board as large as it was, or larger.
   * It is only arranged anew for whoever comes to it, so this says whether it should be
   * asked again.
   */
  arrange(mood: Mood) {
    const { view, surface, areas, had, gone } = this
    const { clientWidth, clientHeight } = view.parentElement!
    const size = [clientWidth, clientHeight].join()
    const now = this.read().flat()
    const before = [...had]
    const isSame =
      size === this.size &&
      now.length === before.length &&
      now.every(({ el }, i) => {
        const [was, { height }] = before[i]
        return was === el && height === heightOf(el)
      })
    if (isSame && (mood === 'busy' || !this.isWanting)) return this.isWanting

    // Each area in one column, to see how tall everything is. On a wide screen they are
    // narrower if there are several on either side of Goals.
    for (const el of surface.querySelectorAll('[data-gap]')) el.remove()
    surface.dataset.flat = ''
    const isOpening = mood === 'opening' || !had.size
    if (isOpening) surface.dataset.beside = ''
    let shape = this.look()
    if (isOpening && shape.beside === 1) {
      delete surface.dataset.beside
      shape = this.look()
    }
    const { written, least } = shape
    if (isOpening) {
      this.further = shape.room - least
      const wide = shape.wide - FRAME
      surface.parentElement!.style.setProperty('--wide', wide + 'px')
    }
    // The board gets no smaller while somebody is there.
    const room = Math.max(shape.room, least + this.further)
    if (isOpening) gone.clear()
    else
      for (const [el, { nth }] of had)
        if (!el.isConnected) gone.set(el.innerHTML, nth)
    const nthOf = ({ el }: Written) =>
      had.get(el)?.nth ?? gone.get(el.innerHTML)
    /** Nobody has seen yet where most of it is. */
    const isNew = (rows: Written[]) =>
      isOpening ||
      rows.filter((row) => nthOf(row) === undefined).length > rows.length / 2
    // They are arranged anew together, as one may be under the other.
    const plans = this.plans(written)
    const tallPlans = tallOf(plans, 0, plans.length)
    const arePlansNew = isNew(plans)
    if (arePlansNew)
      this.isUnder = tallPlans <= room && (isOpening || this.isUnder)
    const starts = written.map((rows, i) => {
      const old = isOpening ? 0 : this.starts[i].length
      const all = (i < 2 ? arePlansNew : isNew(rows))
        ? divide(rows, room)
        : keepColumns(rows.map(nthOf), old || Math.min(1, rows.length))
      while (all.length < old) all.push(rows.length)
      return all
    })
    const tall = Math.max(
      least + this.further,
      this.isUnder ? tallPlans : 0,
      ...starts.flatMap((all, i) =>
        all.map((start, nth) =>
          tallOf(written[i], start, all[nth + 1] ?? written[i].length),
        ),
      ),
    )

    this.size = size
    had.clear()
    for (const el of surface.querySelectorAll('[data-starts]'))
      el.removeAttribute('data-starts')
    surface.style.setProperty('--tall', tall + 'px')
    for (const [i, area] of areas.entries()) {
      const rows = written[i]
      const all = starts[i]
      const count = Math.max(1, all.length)
      area.toggleAttribute('data-kept', all.length > 0)
      area.toggleAttribute('data-columns', count > 1)
      if (count > 1) area.dataset.columns = String(count)
      area.style.setProperty('--columns', String(count))
      // Then the week is on the other side of today, which stays right beside Goals.
      if (AREAS[i] === 'today' && arePlansNew)
        area.toggleAttribute(
          'data-turned',
          count === 2 && (rows[all[1]]?.begins ?? 'section') === 'section',
        )
      for (const [nth, start] of all.entries()) {
        const column = rows.slice(start, all[nth + 1])
        if (!column.length) rows[start]?.head.before(gap(nth))
        else if (nth) {
          const [{ head, lead = 0 }] = column
          head.dataset.starts = ''
          head.style.setProperty('--lead', lead + 'px')
        }
        for (const { el } of column) had.set(el, { nth, height: heightOf(el) })
      }
    }
    delete surface.dataset.flat
    this.written = written
    this.starts = starts
    surface.toggleAttribute('data-under', this.isUnder)
    return (this.isWanting = !isOpening)
  }

  /** How far what comes later is under what there is today. */
  private apart = () =>
    pixels(getComputedStyle(this.areas[0].parentElement!).rowGap)

  /** What there is today, with what comes later under it. */
  private plans([later, today] = this.written) {
    return under(today, later, this.apart())
  }

  /**
   * Where the columns are right now, from left to right, and how far down each of them
   * is written on. One with nothing left in it is still there, without any rows. The
   * room around them is larger while the reader is on the way to the board.
   */
  columns() {
    const isShown = this.areas.map(({ offsetWidth }) => offsetWidth > 0)
    const isOne = this.isUnder && isShown[0] && isShown[1]
    return this.areas.flatMap((area, i) => {
      if (!isShown[i] || (isOne && AREAS[i] === 'soon')) return []
      const flow = area.firstElementChild as HTMLElement
      const gap = pixels(getComputedStyle(flow).columnGap)
      const [x, top] = cornerOf(this.view, flow)
      const count = Number(area.dataset.columns ?? 1)
      const step = (flow.offsetWidth + gap) / count
      const starts = this.starts[i]
      const rows =
        isOne && AREAS[i] === 'today' ? this.plans() : this.written[i]
      return Array.from({ length: count }, (_, at): Column => {
        const nth = 'turned' in area.dataset ? count - 1 - at : at
        const [start, next] = [nth, nth + 1].map(
          (n) => starts[n] ?? rows.length,
        )
        const left = x + at * step
        const tall = tallOf(rows, start, next)
        return {
          ...{ area: AREAS[i], nth, rows: rows.slice(start, next) },
          ...{ left, right: left + step - gap, top, bottom: top + tall },
        }
      })
    })
  }
}
