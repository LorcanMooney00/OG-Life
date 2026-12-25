import { Mesh, place, type Point } from '../geometry'
import { BRASS, BRICK, PAPER, WOOD } from '../shaders'
import { add, type Part } from './shapes'

/** Where the middle of the dial is, and how large it is. */
const DIAL: Point = [0, 86, 27]
const RADIUS = 46
const GRAIN = 760

/** The front of the clock: straight sides and a round top. */
function arch(inset: number): [number, number][] {
  const r = 64 - inset
  const round = Array.from({ length: 25 }, (_, i): [number, number] => {
    const a = (i / 24) * Math.PI
    return [r * Math.cos(a), 88 + r * Math.sin(a)]
  })
  return [[-r, 12 + inset], [r, 12 + inset], ...round]
}

/** The dial, for `art`. */
export function dialArt() {
  const canvas = document.createElement('canvas')
  const size = (canvas.width = canvas.height = 512)
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#efe5cd'
  pen.fillRect(0, 0, size, size)
  pen.fillStyle = pen.strokeStyle = '#2b2019'
  pen.translate(size / 2, size / 2)
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.font = '600 58px Literata, Georgia, serif'
  for (let minute = 0; minute < 60; minute++) {
    const a = (minute / 60) * Math.PI * 2
    const [x, y] = [Math.sin(a), -Math.cos(a)]
    const whole = minute % 5 === 0
    pen.lineWidth = whole ? 8 : 3
    pen.beginPath()
    pen.moveTo(x * 236, y * 236)
    pen.lineTo(x * (whole ? 216 : 224), y * (whole ? 216 : 224))
    pen.stroke()
    if (whole) pen.fillText(String(minute / 5 || 12), x * 178, y * 178 + 4)
  }
  return canvas
}

/** A wooden clock that tells the real time. */
export function clock(): Part[] {
  const wood = new Mesh()
    .slab(arch, -24, 24, 3, (x, y) => [
      y / GRAIN + 0.3,
      (x / GRAIN) * 1.6 + 0.62,
    ])
    .box([-80, 0, -34], [80, 13, 34], 3, GRAIN, 0.41)
  const brass = new Mesh()
  const front = place([DIAL[0], DIAL[1], 23], 1, 0, 90)
  const ring: [number, number][] = [
    ...([
      [53, 0],
      [54, 3],
      [51, 8],
      [47, 8],
      [45, 3],
    ] as [number, number][]),
  ]
  add(brass, (m) => m.lathe(ring, 0, 0, 0, 64), { to: front })
  add(
    brass,
    (m) =>
      m.lathe(
        [
          [4, 6],
          [4, 11],
          [2, 12],
          [0, 12],
        ],
        0,
        0,
        0,
        16,
      ),
    {
      to: front,
    },
  )
  const dial = new Mesh().grid(8, 64, (u, v) => {
    const a = v * Math.PI * 2
    const [x, y] = [u * Math.cos(a), u * Math.sin(a)]
    const spot: Point = [x * RADIUS, DIAL[1] + y * RADIUS, 25]
    return [spot, [0, 0, 1], 0.5 + x / 2, 0.5 - y / 2]
  })
  const hand = (half: number, long: number, z: number) =>
    add(
      new Mesh(),
      (m) => m.box([-half, -8, z], [half, long, z + 1.4], 0.4, 90),
      {
        tone: 'ink',
      },
    )
  return [
    { mesh: wood, kind: WOOD, art: 'wood', colour: '#d9b694' },
    { mesh: brass, kind: BRASS, colour: '#c9b396' },
    { mesh: dial, kind: PAPER, art: 'dial' },
    {
      ...{ mesh: hand(2.4, 24, 0), kind: BRICK, art: 'tones' },
      hand: { at: DIAL, turnsADay: 2 },
    },
    {
      ...{ mesh: hand(1.7, 38, 2), kind: BRICK, art: 'tones' },
      hand: { at: DIAL, turnsADay: 24 },
    },
  ]
}
