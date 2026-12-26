import { divide, keepColumns, tallnessOf, tallOf } from './divide'
import type { Box } from './rest'
import { rowsOf, type Written } from './rowsOf'

/** What the board is divided into, from left to right. Goals are always there. */
export const AREAS = ['today', 'soon', 'goals', 'shopping', 'notes'] as const
export type Area = (typeof AREAS)[number]

/** A column of an area, `nth` counted from 0, and where it is in the room. */
export type Column = Box & { area: Area; nth: number; rows: Written[] }

/** What the reader is doing: nothing yet, nothing right now, or something that no row
 * may move away from. */
export type Mood = 'opening' | 'calm' | 'busy'

/** Below this there is room for a few lines only, as on a phone on its side. */
const LOW = 380
/** On a phone the board goes down this much further than the screen, in screens. */
const FURTHER = 0.5
const PHONE = 681

const from = (view: HTMLElement, el: HTMLElement): [number, number] => {
  const parent = el.offsetParent as HTMLElement | null
  const [left, top] = parent && parent !== view ? from(view, parent) : [0, 0]
  return [left + el.offsetLeft, top + el.offsetTop]
}
const pixels = (words: string) => parseFloat(words) || 0

/**
 * Lays out what is written on the board in columns that go down no further than the
 * screen, or on a phone not much further. A list that is too long goes on in the next
 * column, and is still one list on the page.
 */
export class Areas {
  columns: Column[] = []
  private view: HTMLElement
  private surface: HTMLElement
  private areas: HTMLElement[]
  /** Which column of its area each row is in, and how tall it was. */
  private had = new Map<HTMLElement, { nth: number; height: number }>()
  private size = ''
  private isWanting = false

  constructor(view: HTMLElement) {
    this.view = view
    this.surface = view.querySelector('.board-surface')!
    this.areas = [...this.surface.children] as HTMLElement[]
  }

  private read = () =>
    this.areas.map((area) => (area.offsetWidth ? rowsOf(area) : []))

  /** How far down the writing goes, at the least and at the most. */
  private room(): [number, number] {
    const { view, surface } = this
    const room = getComputedStyle(surface.closest('.board-room')!)
    const edge = getComputedStyle(surface)
    const around =
      surface.parentElement!.offsetHeight -
      surface.offsetHeight +
      pixels(room.paddingTop) +
      pixels(room.paddingBottom) +
      pixels(edge.paddingTop) +
      pixels(edge.paddingBottom)
    const least = Math.max(LOW, Math.floor(view.clientHeight - around))
    const { clientWidth, clientHeight } = view.parentElement!
    return [least, least + (clientWidth < PHONE ? FURTHER * clientHeight : 0)]
  }

  /**
   * Divides it again if anything has changed. Rows only change their columns if the
   * reader isn't busy, so it says whether it should be asked again.
   */
  arrange(mood: Mood) {
    const { view, surface, areas, had } = this
    const { clientWidth, clientHeight } = view.parentElement!
    const size = [clientWidth, clientHeight].join()
    const now = this.read().flat()
    const isSame =
      size === this.size &&
      now.length === had.size &&
      now.every(({ el }) => had.get(el)?.height === el.offsetHeight)
    if (isSame && (mood === 'busy' || !this.isWanting)) return this.isWanting

    // Each area in one column, to see how tall everything is.
    surface.dataset.flat = ''
    const written = this.read()
    const [least, most] = this.room()
    const room = tallnessOf(written, least, most)
    const best = written.map((rows) => divide(rows, room))
    const kept = written.map((rows) =>
      keepColumns(rows.map(({ el }) => had.get(el)?.nth)),
    )
    const tallest = (starts: number[][]) =>
      Math.max(
        ...starts.flatMap((all, i) =>
          all.map((start, nth) =>
            tallOf(written[i], start, all[nth + 1] ?? written[i].length),
          ),
        ),
      )
    const isGood =
      tallest(kept) <= most &&
      kept.every((starts, i) => starts.length === best[i].length)
    const stays = had.size > 0 && mood !== 'opening'
    const starts = stays && (isGood || mood === 'busy') ? kept : best
    const tall = Math.max(starts === best ? room : least, tallest(starts))

    this.size = size
    had.clear()
    for (const el of surface.querySelectorAll('[data-starts]'))
      el.removeAttribute('data-starts')
    surface.style.setProperty('--tall', tall + 'px')
    for (const [i, area] of areas.entries()) {
      const rows = written[i]
      const all = starts[i]
      // What is beside it stays there when somebody ticks off all of a column.
      const was = mood === 'busy' ? Number(area.dataset.columns ?? 1) : 1
      const count = Math.max(1, all.length, was)
      area.toggleAttribute('data-columns', count > 1)
      if (count > 1) area.dataset.columns = String(count)
      area.style.setProperty('--columns', String(count))
      let nth = -1
      for (const [r, { el, head, lead = 0 }] of rows.entries()) {
        if (all.includes(r) && ++nth > 0) {
          head.dataset.starts = ''
          head.style.setProperty('--lead', lead + 'px')
        }
        had.set(el, { nth, height: el.offsetHeight })
      }
    }
    delete surface.dataset.flat
    this.columns = this.measure(written, starts)
    return (this.isWanting = starts === kept && !isGood)
  }

  /** Where the columns are, as far as they reach. */
  private measure(written: Written[][], starts: number[][]) {
    return this.areas.flatMap((area, i) => {
      if (!area.offsetWidth) return []
      const flow = area.firstElementChild as HTMLElement
      const [x, top] = from(this.view, area)
      const gap = pixels(getComputedStyle(flow).columnGap)
      const count = Number(area.dataset.columns ?? 1)
      const step = (area.offsetWidth + gap) / count
      return starts[i].map((start, nth): Column => {
        const next = starts[i][nth + 1] ?? written[i].length
        const left = x + nth * step
        return {
          ...{ area: AREAS[i], nth, rows: written[i].slice(start, next) },
          ...{ left, right: left + step - gap, top },
          bottom: top + tallOf(written[i], start, next),
        }
      })
    })
  }
}
