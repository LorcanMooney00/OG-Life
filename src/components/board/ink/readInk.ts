import type { Ink } from '../../../scene/library'
import {
  PENS,
  type Outline,
  type Pen,
  type Words,
} from '../../../scene/whiteboard/ink'
import { layersOf, type Look } from './layers'
import { linesOf } from './linesOf'

/** What has a stroke before or after it, see overview.css. Only these are asked for one, as
 * that takes Safari longer than all the rest. */
const STROKED = {
  '::before': '.event-line, .check-item span, .writing-line, .measure',
  '::after': '.underlined, .ink-link, .goal-draft > :is(div, label)',
}
/** What holds its place without being seen, or is no part of the board. From the shelves all
 * of the page is hidden, so its style doesn't tell, and to show it for this would take a
 * phone longer than all the rest. */
const HIDDEN = `dialog, .sr-only, .goal-add:disabled, .goal-draft :is(svg, button),
  button:not([data-overdue]) .overdue`
/** Any fainter, and nobody sees it from the shelves. */
const FAINT = 0.05
/** The "+" that a new goal begins with, in the box that it has for that. */
const PLUS: Outline = ['M5 22h14M12 15v14', 2.6]

/** Which pen has that colour, whether it is day or not. */
const pens = new Map(
  Object.entries(PENS).flatMap(([pen, looks]) =>
    looks.map((hex) => {
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return [`rgb(${rgb.join(', ')})`, pen] as [string, Pen]
    }),
  ),
)
const penOf = (colour: string) => pens.get(colour) ?? colour

const lookOf = (style: CSSStyleDeclaration): Look => [
  style.getPropertyValue('-webkit-mask-image'),
  style.getPropertyValue('-webkit-mask-size'),
  style.getPropertyValue('-webkit-mask-position'),
]
const pixels = (css: string) => parseFloat(css) || 0
const short = (n: number) => Math.round(n * 10) / 10
const exact = (n: number) => Math.round(n * 1e4) / 1e4

type Corner = { left: number; top: number }

/** Reads where each line of text and each stroke is. */
class Reader {
  private ink: Ink
  private from: Corner
  /** How many times as large as it is laid out the reader has it. */
  private size: number
  private letters = new Map<string, number>()
  private outlines = new Map<string, number>()

  constructor(board: HTMLElement) {
    const { offsetWidth, offsetHeight } = board
    const box = board.getBoundingClientRect()
    this.from = box
    this.size = box.width / offsetWidth
    const size: Ink['size'] = [offsetWidth, offsetHeight]
    this.ink = { size, letters: [], outlines: [], words: [], strokes: [] }
  }

  read(surface: Element) {
    this.look(surface, 1, Infinity)
    this.ink.letters = [...this.letters.keys()]
    return this.ink
  }

  /** `foot` is where whatever goes on further down is cut off. */
  private look(el: Element, strength: number, foot: number) {
    if (el.matches(HIDDEN)) return
    const style = getComputedStyle(el)
    const clear = strength * Number(style.opacity)
    if (style.display === 'none' || clear < FAINT) return
    if (el instanceof SVGSVGElement) return this.draw(el, clear)
    if (el.matches('.photo-print')) return this.hang(el as HTMLElement, style)
    if (style.overflowY !== 'visible')
      foot = Math.min(foot, el.getBoundingClientRect().bottom)
    this.mark(el, style, clear)
    if (el instanceof HTMLInputElement) this.hint(el, clear)
    for (const child of el.childNodes)
      if (child instanceof Text) this.write(child, style, clear, foot)
      else if (child instanceof Element) this.look(child, clear, foot)
  }

  private write(
    node: Text,
    style: CSSStyleDeclaration,
    clear: number,
    foot: number,
  ) {
    for (const { text, box } of linesOf(node))
      if (box.top + box.height / 2 < foot) this.line(text, box, style, clear)
  }
  private line(
    text: string,
    { left, top, height }: Corner & { height: number },
    style: CSSStyleDeclaration,
    clear: number,
  ) {
    const { fontStyle, fontWeight, fontSize, fontFamily } = style
    const letters = [fontStyle, fontWeight, fontSize, fontFamily].join(' ')
    const [x, y] = this.at({ left, top: top + height / 2 })
    const words: Words = [
      ...([text, short(x), short(y), indexIn(this.letters, letters)] as const),
      ...([penOf(style.color), exact(clear)] as const),
    ]
    this.ink.words.push(words)
  }
  /** What an empty line to write on says. */
  private hint(input: HTMLInputElement, clear: number) {
    const text = input.value || input.placeholder
    const style = getComputedStyle(input, input.value ? null : '::placeholder')
    const { left, top, height } = input.getBoundingClientRect()
    const within = pixels(getComputedStyle(input).paddingLeft) * this.size
    this.line(text, { left: left + within, top, height }, style, clear)
    if (within) this.stroke(PLUS, { left, top }, [1, 1], 'green', clear)
  }

  /** The strokes that belong to something: its own, and those before and after it. */
  private mark(el: Element, style: CSSStyleDeclaration, clear: number) {
    const { backgroundImage, backgroundSize, backgroundPosition } = style
    const lies = [backgroundImage, backgroundSize, backgroundPosition] as Look
    // A name is struck out line by line.
    if (backgroundImage.includes('url('))
      for (const line of el.getClientRects())
        this.fill(lies, line, [line.width, line.height], 'black', clear)
    const pen = penOf(style.backgroundColor)
    const own = lookOf(style)
    if (own[0].includes('url(')) {
      const box = el.getBoundingClientRect()
      this.fill(own, box, [box.width, box.height], pen, clear)
    }
    for (const [which, stroked] of Object.entries(STROKED))
      if (el.matches(stroked)) this.beside(el, which, style, clear)
  }
  private beside(
    el: Element,
    which: string,
    { position, paddingLeft }: CSSStyleDeclaration,
    clear: number,
  ) {
    const style = getComputedStyle(el, which)
    const [width, height] = [style.width, style.height].map(pixels)
    if (style.content === 'none' || style.display === 'none' || !height) return
    const isLying = style.position === 'absolute'
    const from =
      isLying && position === 'static' ? (el as HTMLElement).offsetParent! : el
    const box = from.getBoundingClientRect()
    // It lies within the border of that, also where nobody sees one.
    const [x, y] = isLying
      ? [
          pixels(style.left) + from.clientLeft,
          pixels(style.top) + from.clientTop,
        ]
      : [pixels(paddingLeft), (box.height / this.size - height) / 2]
    const { left, top } = box
    const at = { left: left + x * this.size, top: top + y * this.size }
    const pen = penOf(style.backgroundColor)
    const strength = clear * Number(style.opacity)
    const large = [width * this.size, height * this.size]
    this.fill(lookOf(style), at, large, pen, strength)
  }
  /** All the strokes in one box, as large as it is on the screen. */
  private fill(
    look: Look,
    { left, top }: Corner,
    large: number[],
    pen: Pen,
    clear: number,
  ) {
    const [width, height] = large.map((n) => n / this.size)
    for (const one of layersOf(look, width, height)) {
      const by = [one.left, one.top].map((n) => n * this.size)
      const at = { left: left + by[0], top: top + by[1] }
      this.stroke(one.outline, at, [one.across, one.down], pen, clear)
    }
  }

  /** Whatever is drawn in the page itself. */
  private draw(svg: SVGSVGElement, clear: number) {
    const box = svg.getBoundingClientRect()
    if (!box.width || !box.height) return
    for (const path of svg.querySelectorAll('path')) {
      const style = getComputedStyle(path)
      const { fill, fillOpacity, fillRule, opacity } = style
      const { stroke, strokeWidth } = style
      const { parentElement: group } = path
      const all =
        group === (svg as Element) ? '1' : getComputedStyle(group!).opacity
      const strength = clear * Number(opacity) * Number(all)
      const to = path.getCTM()
      if (!to || strength < FAINT) continue
      const at = {
        left: box.left + to.e * this.size,
        top: box.top + to.f * this.size,
      }
      const d = path.getAttribute('d')!
      const draw = (as: Outline, colour: string, of = 1) =>
        this.stroke(as, at, [to.a, to.d], penOf(colour), strength * of)
      const whole: Outline = fillRule === 'evenodd' ? [d, fillRule] : [d]
      if (fill !== 'none') draw(whole, fill, Number(fillOpacity))
      if (stroke !== 'none') draw([d, pixels(strokeWidth)], stroke)
    }
  }
  private stroke(
    outline: Outline,
    at: Corner,
    [across, down]: number[],
    pen: Pen,
    clear: number,
  ) {
    const { ink, outlines } = this
    const nth = indexIn(outlines, outline.join('|'))
    ink.outlines[nth] = outline
    const [left, top] = this.at(at)
    ink.strokes.push([
      ...([nth, short(left), short(top), exact(across), exact(down)] as const),
      ...([pen, exact(clear)] as const),
    ])
  }

  private hang(photo: HTMLElement, { backgroundImage }: CSSStyleDeclaration) {
    const { offsetWidth: wide, offsetHeight: high } = photo
    // It is turned around its middle.
    const { left, top, width, height } = photo.getBoundingClientRect()
    const [x, y] = this.at({ left: left + width / 2, top: top + height / 2 })
    const spot = [x - wide / 2, y - high / 2, wide, high].map(short)
    this.ink.photo = {
      spot: spot as NonNullable<Ink['photo']>['spot'],
      address: backgroundImage.slice(5, -2),
      isDusk: !!photo.closest('[data-wallpaper="dusk"]'),
    }
  }

  private at({ left, top }: Corner) {
    const { from, size } = this
    return [(left - from.left) / size, (top - from.top) / size]
  }
}

function indexIn(list: Map<string, number>, one: string) {
  if (!list.has(one)) list.set(one, list.size)
  return list.get(one)!
}

/** All that is written on the board right now, whether or not the reader sees it. */
export function readInk(board: HTMLElement): Ink {
  const { transform } = board.style
  // On the way to the shelves it lies on the wall. Nobody sees it without that, as nothing is
  // painted before it is put back.
  if (transform) board.style.transform = ''
  try {
    return new Reader(board).read(board.querySelector('.board-surface')!)
  } finally {
    if (transform) board.style.transform = transform
  }
}
