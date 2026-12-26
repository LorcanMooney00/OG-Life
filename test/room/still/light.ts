import { shadeOf } from './along'
import { veil } from './dots'

/** What still.css has to know of the light: the colours of the enamel in rows from the top
 * down, and how light each kind of thing on the rails is along them. */
export type Light = {
  enamel: number[][][]
  along: Record<'wood' | 'line' | 'lip', number[]>
}

/** Where the first and the last place are that the enamel was measured at. */
const ENDS = ['46px', 'calc(100% - 46px)']
const stops = (all: string[]) =>
  all.map((one, i) =>
    [one, i ? i === all.length - 1 && ENDS[1] : ENDS[0]]
      .filter(Boolean)
      .join(' '),
  )

/** The enamel is as light as its top from one end to the other, and what it loses
 * further down lies over that. It is the same everywhere but for a step or two, so it
 * goes by what is in the middle, where the reader starts. */
function enamelOf(rows: number[][][]) {
  const [top] = rows
  const middle = Math.floor(top.length / 2)
  const across = top.map((colour) => `rgb(${colour.map(Math.round).join(' ')})`)
  const down = rows.map((row) => {
    const [r, g, b, a] = veil(top[middle], row[middle])
    const tone = [r, g, b].map(Math.round).join(' ')
    return `rgb(${tone} / ${+a.toFixed(3)})`
  })
  return [
    `linear-gradient(${stops(down).join(', ')})`,
    `linear-gradient(90deg, ${stops(across).join(', ')})`,
  ].join(', ')
}

/** The light on one screen, by day or in the evening. */
const block = (where: string, { enamel, along }: Light) => `${where} {
  --enamel: ${enamelOf(enamel)};
  --on-wood: ${shadeOf(along.wood)};
  --on-line: ${shadeOf(along.line)};
  --on-lip: ${shadeOf(along.lip)};
}`

const DARK = `:root[data-appearance='dark'] .still-room`
export const lightCss = (of: (form: string, isDark: boolean) => Light) => `
/* How light it is on the enamel, and how much darker the rails of the board are than at
   their lightest end. test/room/still measures it in the scene, and writes this file. */
${block('.still-room', of('narrow', false))}
${block(DARK, of('narrow', true))}
@media (min-aspect-ratio: 1) {
${block('.still-room', of('wide', false))}
${block(DARK, of('wide', true))}
}
`
