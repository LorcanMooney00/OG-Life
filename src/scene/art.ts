import { bindingOf } from '../lib/bindings'
import { hands, type Look } from '../lib/notebooks'

type Pen = CanvasRenderingContext2D
export type Cover = Look['covers'][number]

const LEATHER = 'rgb(128,0,0)'
// Red is the height of the leather, green is gold foil. Foil sits pressed in.
export const FOIL = 'rgb(92,255,0)'

export function canvas(width: number, height: number, fill: string) {
  const el = document.createElement('canvas')
  el.width = Math.round(width)
  el.height = Math.round(height)
  const c = el.getContext('2d')!
  c.fillStyle = fill
  c.fillRect(0, 0, el.width, el.height)
  return c
}

export function emblem(
  c: Pen,
  index: number,
  x: number,
  y: number,
  size: number,
) {
  c.save()
  c.translate(x - size / 2, y - size / 2)
  c.scale(size / 100, size / 100)
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = Math.max(2.8, 190 / size)
  c.stroke(new Path2D(bindingOf(index).emblem))
  c.restore()
}

/** Foil is drawn by colour, so an emoji in a name would come out wrong. */
export const lettering = (text: string) =>
  text.replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '').trim()

/** Titles shrink to fit instead of running off the leather. */
export function fit(
  c: Pen,
  text: string,
  weight: number,
  size: number,
  room: number,
) {
  const family = 'Literata, Georgia, serif'
  c.font = `${weight} ${size}px ${family}`
  const width = c.measureText(text).width
  if (width > room) c.font = `${weight} ${(size * room) / width}px ${family}`
}

/**
 * Leather with a joint and a frame of gold lines, as every cover begins, and where
 * on it there is room. `m` is what everything on it is measured by.
 */
export function leather(aspect: number) {
  const h = 1100
  const w = Math.min(1700, h * aspect)
  const c = canvas(w, h, LEATHER)
  const m = Math.min(w, h)
  // The joint where the board folds.
  const joint = c.createLinearGradient(0, 0, m * 0.13, 0)
  joint.addColorStop(0, 'rgb(120,0,0)')
  joint.addColorStop(0.42, 'rgb(118,0,0)')
  joint.addColorStop(0.62, 'rgb(48,0,0)')
  joint.addColorStop(0.84, 'rgb(136,0,0)')
  joint.addColorStop(1, LEATHER)
  c.fillStyle = joint
  c.fillRect(0, 0, m * 0.13, h)

  const left = m * 0.18
  const edge = m * 0.065
  const right = w - edge
  const cx = (left + right) / 2
  const frame = (inset: number, line: number, notch: number) => {
    const [x0, y0, x1, y1] = [
      left + inset,
      edge + inset,
      right - inset,
      h - edge - inset,
    ]
    c.lineWidth = line
    c.beginPath()
    c.moveTo(x0 + notch, y0)
    c.lineTo(x1 - notch, y0)
    c.arc(x1, y0, notch, Math.PI, Math.PI / 2, true)
    c.lineTo(x1, y1 - notch)
    c.arc(x1, y1, notch, -Math.PI / 2, Math.PI, true)
    c.lineTo(x0 + notch, y1)
    c.arc(x0, y1, notch, 0, -Math.PI / 2, true)
    c.lineTo(x0, y0 + notch)
    c.arc(x0, y0, notch, Math.PI / 2, 0, true)
    c.closePath()
    c.stroke()
  }
  // A plain pressed line outside two gold ones.
  c.strokeStyle = 'rgb(70,0,0)'
  frame(-m * 0.022, m * 0.008, 0.01)
  c.strokeStyle = c.fillStyle = FOIL
  frame(m * 0.004, m * 0.0065, m * 0.05)
  frame(m * 0.024, m * 0.003, m * 0.05)
  for (const x of [left + m * 0.02, right - m * 0.02])
    for (const y of [edge + m * 0.02, h - edge - m * 0.02]) {
      c.beginPath()
      c.arc(x, y, m * 0.0085, 0, Math.PI * 2)
      c.fill()
    }
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  return { c, h, m, left, right, cx }
}
type Leather = ReturnType<typeof leather>

/** The emblem of a book in a ring of gold. */
export function medallion(
  { c, m, cx }: Leather,
  index: number,
  cy: number,
  ring: number,
) {
  c.fillStyle = 'rgb(96,0,0)'
  c.beginPath()
  c.arc(cx, cy, ring, 0, Math.PI * 2)
  c.fill()
  c.lineWidth = m * 0.006
  for (const r of [1, 1.09]) {
    c.beginPath()
    c.arc(cx, cy, ring * r, 0, Math.PI * 2)
    c.stroke()
    c.lineWidth = m * 0.0028
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    c.fillStyle = FOIL
    c.beginPath()
    c.arc(
      cx + ring * 1.17 * Math.cos(a),
      cy + ring * 1.17 * Math.sin(a),
      m * (i % 9 ? 0.0032 : 0.0075),
      0,
      Math.PI * 2,
    )
    c.fill()
  }
  emblem(c, index, cx, cy, ring * 1.16)
}

/** The line under a title, with a square in the middle of it. */
export function rule({ c, m, cx }: Leather, y: number) {
  c.fillRect(cx - m * 0.16, y, m * 0.13, m * 0.0035)
  c.fillRect(cx + m * 0.03, y, m * 0.13, m * 0.0035)
  c.save()
  c.translate(cx, y + m * 0.0018)
  c.rotate(Math.PI / 4)
  c.fillRect(-m * 0.008, -m * 0.008, m * 0.016, m * 0.016)
  c.restore()
}

/** At the foot of a cover, what the two of them call all of this. */
export function plate(
  { c, h, m, left, right, cx }: Leather,
  name: string,
  y = h - m * 0.155,
) {
  const words = lettering(name) || 'OG Life'
  fit(c, words, 500, m * 0.075, (right - left) * 0.7)
  c.fillText(words, cx, y)
}

export function coverArt(index: number, cover: Cover, aspect: number) {
  const label = lettering(cover.name) || 'Notebook'
  const bound = leather(aspect)
  const { c, h, m, left, right, cx } = bound
  // A wide cover is short, so its title sits closer in to clear the name below.
  const wide = aspect > 0.75
  const ring = m * (wide ? 0.17 : 0.21)
  const cy = h * (wide ? 0.32 : 0.35)
  medallion(bound, index, cy, ring)

  const title = cy + ring * 1.17 + m * (wide ? 0.155 : 0.2)
  fit(c, label, 500, m * 0.125, (right - left) * 0.8)
  c.fillText(label, cx, title)
  rule(bound, title + m * (wide ? 0.05 : 0.062))
  plate(bound, cover.plate)
  return c.canvas
}

/** `girth` is how many times thicker the book is than its binding says. */
export function spineArt(index: number, name: string, girth: number) {
  const label = lettering(name) || 'Notebook'
  const { thick, tall } = bindingOf(index)
  const h = 1024
  const w = ((thick * girth) / tall) * h
  const c = canvas(w, h, LEATHER)
  c.strokeStyle = c.fillStyle = FOIL
  for (const at of [0.075, 0.2, 0.36, 0.8, 0.925])
    for (const side of [-1, 1]) {
      c.fillRect(0, h * at + side * 18 - 1.6, w, 3.2)
    }
  c.fillRect(0, 9, w, 4)
  c.fillRect(0, h - 13, w, 4)
  // A darker label panel behind the title.
  c.fillStyle = 'rgb(74,0,0)'
  c.fillRect(0, h * 0.36 + 26, w, h * 0.44 - 52)
  c.fillStyle = FOIL
  c.lineWidth = 2.4
  c.strokeRect(w * 0.13, h * 0.36 + 36, w * 0.74, h * 0.44 - 72)
  emblem(c, index, w / 2, h * 0.28, w * 0.56)
  c.save()
  c.translate(w / 2, h * 0.58)
  c.rotate(Math.PI / 2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  fit(c, label, 600, w * 0.52, h * 0.345)
  c.fillText(label, 0, w * 0.02)
  c.restore()
  for (const y of [0.137, 0.862]) {
    c.save()
    c.translate(w / 2, h * y)
    c.rotate(Math.PI / 4)
    c.fillRect(-6, -6, 12, 12)
    c.restore()
  }
  return c.canvas
}

export type Stock = { leaf: string; ink: string; rule: string; margin: string }

export function handFont(hand: Look['hand']) {
  return `"${hands[hand].font}"`
}

function inked(c: Pen, text: string, size: number, family: string, y: number) {
  const { width } = c.canvas
  c.font = `400 ${size}px ${family}, Kalam, cursive`
  const room = (width * 0.72) / c.measureText(text).width
  if (room < 1) c.font = `400 ${size * room}px ${family}, Kalam, cursive`
  c.fillText(text, width / 2, y)
}

/** The first page carries the title and who it belongs to. The rest are blank
 * sheets, drawn when `cover` is null, and an album has no lines on them. */
export function pageArt(
  aspect: number,
  stock: Stock,
  { hand, paper }: Pick<Look, 'hand' | 'paper'>,
  cover: Cover | null,
  isAlbum: boolean,
) {
  const h = 1200
  const w = Math.min(1700, h * aspect)
  const c = canvas(w, h, stock.leaf)
  const m = Math.min(w, h)
  if (!cover) {
    if (isAlbum) return c.canvas
    c.fillStyle = stock.rule
    if (paper === 'dotted' || paper === 'squared') {
      const step = h / 34
      if (paper === 'squared') c.globalAlpha = 0.4
      for (let y = step; y < h; y += step) {
        if (paper === 'squared') c.fillRect(0, y, w, 1.6)
        else for (let x = step; x < w; x += step) c.fillRect(x - 2, y - 2, 4, 4)
      }
      if (paper === 'squared')
        for (let x = step; x < w; x += step) c.fillRect(x, 0, 1.6, h)
      return c.canvas
    }
    for (let y = h * 0.1; y < h * 0.96; y += h * 0.04)
      c.fillRect(w * 0.04, y, w * 0.92, 1.6)
    c.globalAlpha = 0.45
    c.fillStyle = stock.margin
    c.fillRect(m * 0.12, 0, 1.8, h)
    return c.canvas
  }
  c.fillStyle = c.strokeStyle = stock.ink
  c.textAlign = 'center'
  const family = handFont(hand)
  inked(c, cover.name, m * 0.125, family, h * 0.4)
  c.globalAlpha = 0.6
  c.fillRect(w / 2 - m * 0.07, h * 0.44, m * 0.14, 3)
  c.globalAlpha = 0.8
  c.font = `500 ${m * 0.058}px "Source Sans 3", sans-serif`
  const what = isAlbum ? 'album' : 'notebook'
  c.fillText(`This ${what} belongs to`, w / 2, h * 0.53)
  c.globalAlpha = 1
  inked(c, cover.owner, m * 0.105, family, h * 0.53 + m * 0.14)
  return c.canvas
}

export function cardArt() {
  const c = canvas(512, 200, '#f6e9c6')
  c.strokeStyle = '#8b6f4a'
  c.lineWidth = 3
  c.strokeRect(14, 14, 484, 172)
  c.fillStyle = '#211811'
  c.textAlign = 'center'
  c.font = '700 66px Kalam, cursive'
  c.fillText('Shelf index', 256, 98)
  c.fillStyle = '#4c3b2b'
  c.font = '400 44px Kalam, cursive'
  c.fillText('Find a page', 256, 152)
  return c.canvas
}
