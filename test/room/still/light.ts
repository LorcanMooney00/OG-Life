import { PLACES } from './along'
import { brightest, mix, veil, type Dot } from './dots'
import { ROWS, type enamelOf } from './enamel'
import { HIGHER, type Along } from './frame'
import type { Form } from './screens'

/** What still.css has to know of the light: the colours of the enamel, how light each kind
 * of thing on the rails is along them, and what the lamp leaves of the colour of the
 * wall. */
export type Light = {
  enamel: ReturnType<typeof enamelOf>
  along: Along
  /** The upper rail of a board that is `HIGHER`, and how high this one is. */
  higher: Pick<Along, 'top' | 'under'>
  high: number
  paint: Dot[]
  /** What lies over all of the plaster further away from the board, which is as light as in
   * the sun. */
  far: Dot
}

/** A colour, and where it is. The fifth number of one is how much more of it there is for each
 * 1000 pixels that a board is higher. */
type Stop = [colour: Dot, at: number]
/** The most that a board is higher or lower than the one that all this is measured on. */
const APART = 0.45

/** Without those that are on the way from one to another anyway. */
function fewest(all: Stop[]) {
  const seen = all.map(([[r, g, b, a = 1, more = 0], at]) =>
    [r * a, g * a, b * a, 255 * a, 255 * more * APART, at].map(Number),
  )
  const isOnTheWay = (i: number, from: number, to: number) => {
    const [a, b] = [seen[from], seen[to]]
    const t = (all[i][1] - all[from][1]) / (all[to][1] - all[from][1])
    return mix(a, b, t).every((n, c) => Math.abs(n - seen[i][c]) < 0.4)
  }
  const kept = [0]
  while (kept.at(-1)! < all.length - 1) {
    const from = kept.at(-1)!
    let to = all.length - 1
    while (all.some((_, i) => i > from && i < to && !isOnTheWay(i, from, to)))
      to--
    kept.push(to)
  }
  return kept.map((i) => all[i])
}

const few = (n: number) => +n.toFixed(3)
function tone([r, g, b, a = 1]: Dot, part = few(a) + '') {
  const colour = [r, g, b].map(Math.round).join(' ')
  return `rgb(${colour}${a < 1 ? ` / ${part}` : ''})`
}
/** A gradient that has them where `where` says. */
function gradient(
  way: string,
  all: Stop[],
  where: (at: number) => string,
  look: (colour: Dot) => string = (colour) => tone(colour),
) {
  const stops = fewest(all).map(([dot, at]) => `${look(dot)} ${where(at)}`)
  return `linear-gradient(${way}, ${stops.join(', ')})`
}
/** From the left end of the board on, where `--m` is as long as `k`. */
const along = (
  all: Dot[],
  where: (at: string) => string,
  look?: (colour: Dot) => string,
) =>
  gradient(
    '90deg',
    all.map((colour, i) => [colour, PLACES[i]]),
    (at) => `calc(${where(`${at} * var(--m)`)})`,
    look,
  )

/** How light the enamel is along its top, and over that what it loses further down, which is
 * the same everywhere but for a step or two. On all of that lies the picture of what the
 * laminate shows, where `mirrorAt` has it. */
const enamelLayers = ({ along: top, down }: Light['enamel']) =>
  [
    'var(--mirrored) calc(50% + var(--mirror-across)) var(--mirror-down) / var(--mirror-wide) no-repeat',
    gradient(
      '180deg',
      down.map((colour, i) => [colour, ROWS[i]]),
      (row) => `calc(46px + ${row} * (100% - 92px))`,
    ),
    along(top, (at) => `46px + ${at}`),
  ].join(', ')
/** What has to lie over something that is as light all along as where it is lightest. */
const shades = (all: Dot[]) => all.map((colour) => veil(brightest(all), colour))
const shade = (all: Dot[]) => along(shades(all), (at) => at)
/** The same for what is lighter on a higher board, `there`, than on one that is `high`.
 * `--tall` is how high this one is, in thousands of pixels. */
function risingShade(here: Dot[], there: Dot[], high: number) {
  const most = brightest([...here, ...there])
  const all = here.map((colour, i) => {
    const shade = veil(most, colour)
    // As much of the same shade as comes closest to that.
    const whole = most.map((n, c) => n - shade[c])
    const part = (of: number[]) =>
      of.reduce((sum, n, c) => sum + n * whole[c], 0)
    const then = part(most.map((n, c) => n - there[i][c])) / part(whole)
    return [...shade, ((then - shade[3]) / (HIGHER - high)) * 1000]
  })
  return along(
    all,
    (at) => at,
    (dot) => {
      const more = dot[4]
      const none = few(dot[3] - (more * high) / 1000)
      return tone(dot, `calc(${none} + ${few(more)} * var(--tall))`)
    },
  )
}
/** The wall is seen a little smaller than it is, and there is some of it on the left, for as
 * far as anyone can see. still.css has the same number. */
const alongWall = (paint: Dot[]) =>
  along(shades(paint), (at) => `(2000px + ${at}) * var(--wall-is)`)

/** The light on one screen, by day or in the evening. */
const block = (
  where: string,
  { enamel, along: rails, higher, high, far, paint }: Light,
) => `${where} {
  --enamel: ${enamelLayers(enamel)};
  --on-top: ${risingShade(rails.top, higher.top, high)};
  --under-top: ${risingShade(rails.under, higher.under, high)};
  --on-wood: ${shade(rails.wood)};
  --on-line: ${shade(rails.line)};
  --on-lip: ${shade(rails.lip)};
  --on-paint: ${alongWall(paint)};
  --on-plaster: linear-gradient(${tone(far)} 0 0);
}`

const DARK = `:root[data-appearance='dark'] .still-room`
/** In the evening all of it goes by the lamp, which shines further along beside a wide
 * board. */
const byLamp = (css: string) =>
  css.replaceAll('* var(--m)', '* var(--lit) + var(--lit-from)')
export const lightCss = (of: (form: Form, isDark: boolean) => Light) => `
/* How light it is on the enamel, and how much darker the rails of the board and the wall
   are further from the lamp and out of the sun. test/room/still measures it in the scene,
   and writes this file. */
${block('.still-room', of('narrow', false))}
${byLamp(block(DARK, of('narrow', true)))}
@media (min-aspect-ratio: 1) {
${block('.still-room', of('wide', false))}
${byLamp(block(DARK, of('wide', true)))}
}
`
