import { PLACES } from './along'
import { brightest, mix, veil, type Dot } from './dots'
import { ROWS, type enamelOf } from './enamel'
import type { Along } from './frame'
import type { Form } from './screens'

/** What still.css has to know of the light: the colours of the enamel, how light each kind
 * of thing on the rails is along them, and what the lamp leaves of the colour of the
 * wall. */
export type Light = {
  enamel: ReturnType<typeof enamelOf>
  along: Along
  paint: Dot[]
  /** What lies over all of the plaster further away from the board, which is as light as in
   * the sun. */
  far: Dot
}

/** A colour, and where it is. */
type Stop = [colour: Dot, at: number]

/** Without those that are on the way from one to another anyway. */
function fewest(all: Stop[]) {
  const seen = all.map(([[r, g, b, a = 1], at]) =>
    [r * a, g * a, b * a, 255 * a, at].map(Number),
  )
  const isOnTheWay = (i: number, from: number, to: number) => {
    const [a, b] = [seen[from], seen[to]]
    const t = (seen[i][4] - a[4]) / (b[4] - a[4])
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

function tone([r, g, b, a = 1]: Dot) {
  const part = a < 1 ? ` / ${+a.toFixed(3)}` : ''
  return `rgb(${[r, g, b].map(Math.round).join(' ')}${part})`
}
/** A gradient that has them where `where` says. */
function gradient(way: string, all: Stop[], where: (at: number) => string) {
  const stops = fewest(all).map(([dot, at]) => `${tone(dot)} ${where(at)}`)
  return `linear-gradient(${way}, ${stops.join(', ')})`
}
/** From the left end of the board on, where `--m` is as long as `k`. */
const along = (all: Dot[], where: (at: string) => string) =>
  gradient(
    '90deg',
    all.map((colour, i) => [colour, PLACES[i]]),
    (at) => `calc(${where(`${at} * var(--m)`)})`,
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
/** The wall is seen a little smaller than it is, and there is some of it on the left. */
const alongWall = (paint: Dot[]) =>
  along(shades(paint), (at) => `(240px + ${at}) * var(--wall-is)`)

/** The light on one screen, by day or in the evening. */
const block = (
  where: string,
  { enamel, along: rails, far, paint }: Light,
) => `${where} {
  --enamel: ${enamelLayers(enamel)};
  --on-top: ${shade(rails.top)};
  --under-top: ${shade(rails.under)};
  --on-wood: ${shade(rails.wood)};
  --on-line: ${shade(rails.line)};
  --on-lip: ${shade(rails.lip)};
  --on-paint: ${alongWall(paint)};
  --on-plaster: linear-gradient(${tone(far)} 0 0);
}`

const DARK = `:root[data-appearance='dark'] .still-room`
export const lightCss = (of: (form: Form, isDark: boolean) => Light) => `
/* How light it is on the enamel, and how much darker the rails of the board and the wall
   are further from the lamp and out of the sun. test/room/still measures it in the scene,
   and writes this file. */
${block('.still-room', of('narrow', false))}
${block(DARK, of('narrow', true))}
@media (min-aspect-ratio: 1) {
${block('.still-room', of('wide', false))}
${block(DARK, of('wide', true))}
}
`
