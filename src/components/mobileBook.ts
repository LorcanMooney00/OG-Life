import { bindings } from '../lib/bindings'

type Pen = CanvasRenderingContext2D
type Sheet = { delay: number; duration: number; tint: string; bow: number }
type Pose = {
  dx: number
  dy: number
  roll: number
  tilt: number
  scale: number
  face: number
  depth: number
  travel: number
  turn: number
}

function wash(ctx: Pen, width: number, stops: [number, string][]) {
  const gradient = ctx.createLinearGradient(0, 0, width, 0)
  for (const [at, color] of stops) gradient.addColorStop(at, color)
  return gradient
}

// Use the same engraved paths as the desktop cover. Stamp the lettering,
// stitching and foil once, before the cover starts moving.
function makeCover(
  root: HTMLElement,
  w: number,
  h: number,
  ratio: number,
  cloth: string,
  label: string,
) {
  const cover = document.createElement('canvas')
  cover.width = Math.ceil(w * ratio)
  cover.height = Math.ceil(h * ratio)
  const c = cover.getContext('2d')
  if (!c) return null
  c.scale(cover.width / w, cover.height / h)
  c.beginPath()
  c.roundRect(0, 0, w, h, [0, 8, 8, 0])
  c.clip()
  c.fillStyle = cloth
  c.fillRect(0, 0, w, h)
  c.fillStyle = wash(c, w, [
    [0, '#180d07bf'],
    [0.035, '#f8d4a229'],
    [0.068, '#170d088c'],
    [0.082, '#ffe1ac1f'],
    [0.14, '#24120726'],
    [0.85, '#ffc99109'],
    [0.985, '#1609042b'],
    [1, '#180c04a6'],
  ])
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#ffe4c211'
  for (let y = 0; y < h; y += 6.1) c.fillRect(0, y, w, 1)
  c.strokeStyle = '#ffe3b172'
  c.lineWidth = 1.6
  c.setLineDash([4, 5])
  c.strokeRect(w * 0.1, h * 0.017, w * 0.87, h * 0.966)
  c.setLineDash([])
  c.strokeStyle = '#ffe0a2ce'
  c.strokeRect(0.14 * w, 0.04 * h, 0.79 * w, 0.92 * h)
  c.strokeStyle = '#ffe0a278'
  c.strokeRect(0.153 * w, 0.0465 * h, 0.764 * w, 0.907 * h)

  const size = Math.min(w * 0.16, h * 0.13)
  const cx = w * 0.535
  const cy = (w / h >= 0.75 ? 0.12 : 0.21) * h + size * 0.82
  c.textAlign = 'center'
  c.fillStyle = '#ffebc5'
  c.font = '550 ' + size + 'px Literata, Georgia, serif'
  c.fillText('OG Life', cx, cy, w * 0.7)
  const divider = cy + size * 0.8
  c.fillStyle = '#e5c282'
  c.fillRect(cx - w * 0.22, divider, w * 0.18, 1.5)
  c.fillRect(cx + w * 0.04, divider, w * 0.18, 1.5)
  c.save()
  c.translate(cx, divider)
  c.rotate(Math.PI / 4)
  c.fillRect(-3.5, -3.5, 7, 7)
  c.restore()
  c.fillStyle = '#ffe0a2'
  c.font = '650 ' + size * 0.29 + 'px "Source Sans 3", sans-serif'
  c.fillText(
    label.toUpperCase().split('').join('\u2009'),
    cx,
    divider + size * 0.6,
    w * 0.65,
  )

  const scale = Math.min((w * 0.66) / 260, (h * 0.39) / 180)
  c.translate(cx - 130 * scale, h * (w / h >= 0.75 ? 0.91 : 0.86) - 180 * scale)
  c.scale(scale, scale)
  c.beginPath()
  c.arc(156, 62, 25, 0, Math.PI * 2)
  c.fill()
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = '#ffe0a2'
  for (const path of root.querySelectorAll<SVGPathElement>(
    '.board-front .engraving path',
  )) {
    c.save()
    for (const transform of path.transform.baseVal) {
      const { a, b, c: xy, d, e, f } = transform.matrix
      c.transform(a, b, xy, d, e, f)
    }
    c.lineWidth = Number(path.getAttribute('stroke-width')) || 2
    c.stroke(new Path2D(path.getAttribute('d')!))
    c.restore()
  }
  return cover
}

// Draw curved edges and lines at their projected width. Very narrow
// sheets never squash a full-size texture down to a single column.
function paper(
  c: Pen,
  w: number,
  h: number,
  sheet: Sheet,
  angle: number,
  title: string | null,
) {
  const lift = Math.sin(Math.PI * angle)
  const left = angle > 0.5
  const width = w * Math.abs(Math.cos(Math.PI * angle)) * (1 - 0.055 * lift)
  if (width < 0.5) return
  const bend = -sheet.bow * lift * Math.min(w / 55, 10)
  const tip = bend * 0.62
  c.save()
  c.globalAlpha *= Math.min(1, width / 5)
  if (left) c.scale(-1, 1)
  // A short shadow tracks the free edge without a full-frame blur.
  if (lift > 0.001) {
    const shadow = 3 + lift * 14
    c.save()
    c.translate(width, tip)
    c.globalAlpha *= lift
    c.fillStyle = wash(c, shadow, [
      [0, '#2d170b4d'],
      [1, '#2d170b00'],
    ])
    c.fillRect(0, 0, shadow, h)
    c.restore()
  }
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(width * 0.54, bend, width, tip)
  c.lineTo(width, h + tip)
  c.quadraticCurveTo(width * 0.54, h + bend, 0, h)
  c.closePath()
  c.fillStyle = sheet.tint
  c.fill()
  c.fillStyle = wash(c, width, [
    [0, '#35241448'],
    [0.045, '#795c3a21'],
    [0.16, '#fffdf340'],
    [0.74, '#fffdf300'],
    [0.93, '#b29b7620'],
    [1, '#725a3f55'],
  ])
  c.fill()
  c.lineWidth = 1
  c.strokeStyle = '#9b8a6eaa'
  c.stroke()
  if (title === null && width > 3) {
    c.beginPath()
    for (let i = 0; i < 22; i++) {
      const y = ((90 + i * 32) * h) / 800
      c.moveTo(width * 0.05, y + 0.1 * bend)
      c.quadraticCurveTo(width * 0.54, y + 0.95 * bend, width * 0.96, y + tip)
    }
    c.strokeStyle = '#817e7287'
    c.lineWidth = Math.max(1, h / 710)
    c.stroke()
    c.fillStyle = '#a55b4399'
    c.fillRect(
      width * 0.13,
      h * 0.042 + bend * 0.23,
      Math.min(1.3, width * 0.006),
      h * 0.925,
    )
  } else if (title && !left && width > 6) {
    c.translate(width / 2, h * 0.46 + bend * 0.66)
    c.scale(width / w, 1)
    c.fillStyle = '#1a1713'
    c.textAlign = 'center'
    c.font = '400 ' + Math.min(w * 0.125, h * 0.115) + 'px Kalam, cursive'
    c.fillText(title, 0, 0, w * 0.85)
    c.fillRect(-28, 25, 56, 2)
  }
  c.restore()
}

export function mobileBook(
  root: HTMLElement,
  bounds: DOMRect,
  index: number,
  sheets: Sheet[],
) {
  const canvas = root.querySelector<HTMLCanvasElement>('.book-canvas')!
  const { width: w, height: h } = bounds
  const { width, height } = root.getBoundingClientRect()
  // Budget pixels for the complete frame, independent of how many leaves
  // are visible or how high the device's native resolution is.
  const ratio = Math.min(
    devicePixelRatio,
    2,
    Math.sqrt(1600000 / (width * height)),
  )
  const c = canvas.getContext('2d')
  if (!c) return null
  const cloth = bindings[index].cloth
  const label = root.querySelector('.board-stamp span')!.textContent!
  const cover = makeCover(root, w + 14, h + 24, ratio, cloth, label)
  if (!cover) return null
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  c.scale(canvas.width / width, canvas.height / height)
  const stock = getComputedStyle(root).getPropertyValue('--leaf').trim()
  const light = c.createRadialGradient(width, 0, 0, width, 0, height * 1.1)
  light.addColorStop(0, '#fff0c451')
  light.addColorStop(0.6, '#ffc5790a')
  light.addColorStop(1, '#140e1855')
  const angles = sheets.map(() => 0)
  const spine = wash(c, 24, [
    [0, '#1c0c07ab'],
    [0.28, '#ffdea035'],
    [0.8, '#13080070'],
    [1, '#14080125'],
  ])
  const cast = c.createLinearGradient(0, h, 0, h + 42)
  cast.addColorStop(0, '#19090099')
  cast.addColorStop(1, '#19090000')
  const hinge = wash(c, -w * 0.25, [
    [0, '#331a0c6b'],
    [0.35, '#331a0c2b'],
    [1, '#331a0c00'],
  ])
  function draw(
    ctx: Pen,
    front: HTMLCanvasElement,
    time: number,
    pose: Pose,
    offset: number,
    reveal: number,
  ) {
    const { dx, dy, roll, tilt, scale, face, turn, depth, travel } = pose
    ctx.clearRect(0, 0, width, height)
    if (face < 0.002) return
    ctx.save()
    ctx.translate(width / 2 + dx, height / 2 + dy)
    ctx.rotate((roll * Math.PI) / 180)
    ctx.scale(scale, scale * Math.cos((tilt * Math.PI) / 180))
    ctx.translate(offset, 0)
    ctx.scale(face, 1)
    ctx.translate(-w / 2, -h / 2)

    // The destination is stationary underneath the canvas. By the time
    // the final sheet lifts, the book is aligned with the actual page.
    if (reveal < 1) {
      ctx.globalAlpha = 1 - reveal
      ctx.fillStyle = cast
      ctx.fillRect(-17, h, w + 22, 42)
      ctx.save()
      ctx.translate(-17, -12)
      ctx.fillStyle = cloth
      ctx.beginPath()
      ctx.roundRect(0, 0, 24, h + 24, [8, 0, 0, 8])
      ctx.fill()
      ctx.fillStyle = '#d5ad59'
      for (const band of [0.12, 0.87]) ctx.fillRect(0, h * band, 24, 5)
      ctx.fillStyle = spine
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = '#ad9775'
      ctx.fillRect(w, 0, 5, h + 5)
      ctx.fillRect(0, h, w, 5)
      ctx.fillStyle = stock
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
    }
    const boardWidth = (w + 14) * Math.cos(Math.PI * turn)
    if (boardWidth < -0.5 && depth > 0) {
      ctx.fillStyle = cloth
      ctx.fillRect(-2, -12, boardWidth, h + 24)
      ctx.fillStyle = '#dfd5c6'
      ctx.fillRect(-2, 0, boardWidth * 0.97, h)
      ctx.fillStyle = hinge
      ctx.fillRect(-2, 0, boardWidth * 0.97, h)
    }
    if (turn > 0) {
      for (let i = 0; i < sheets.length; i++) {
        const q = Math.max(
          0,
          Math.min(1, (time - sheets[i].delay) / sheets[i].duration),
        )
        const fraction = q * q * (3 - 2 * q)
        // The last page fills the phone. Ease its visible edge to the bezel
        // over its full duration, with no second half hidden offscreen.
        angles[i] =
          i === sheets.length - 1 ? Math.acos(1 - fraction) / Math.PI : fraction
      }
      // Only the nearest resting sheet and leaves in flight can be seen.
      for (let i = 0; i < sheets.length; i++) {
        if (angles[i] > 0.5 && angles[i + 1] !== 1 && depth > 0)
          paper(ctx, w, h, sheets[i], angles[i], i === 0 ? label : null)
      }
      for (let i = sheets.length - 1; i >= 0; i--) {
        if (angles[i] <= 0.5 && angles[i - 1] !== 0)
          paper(ctx, w, h, sheets[i], angles[i], i === 0 ? label : null)
      }
    }
    if (boardWidth > 0.5) {
      ctx.drawImage(front, -2, -12, boardWidth, h + 24)
      const glint = wash(ctx, boardWidth, [
        [0, '#ffecbc00'],
        [0.34, '#ffd99110'],
        [0.55, '#fff1c75e'],
        [0.85, '#ffecbc00'],
      ])
      ctx.globalAlpha = 0.6 * travel * (1 - 2 * turn)
      ctx.fillStyle = glint
      ctx.fillRect(-2, -12, boardWidth, h + 24)
      ctx.globalAlpha = 0.32 * Math.sin(Math.PI * turn)
      ctx.fillStyle = '#1a1713'
      ctx.fillRect(-2, -12, boardWidth, h + 24)
      ctx.globalAlpha = 0.9 * Math.sin(Math.PI * turn)
      ctx.translate(boardWidth - 2, 0)
      ctx.fillStyle = wash(ctx, 24, [
        [0, '#19090065'],
        [1, '#19090000'],
      ])
      ctx.fillRect(0, 0, 24, h)
    }
    ctx.restore()
    if (depth > 0) {
      ctx.globalAlpha = Math.min(1, travel * depth)
      ctx.fillStyle = light
      ctx.fillRect(0, 0, width, height)
      ctx.globalAlpha = 1
    }
  }
  return {
    canvas,
    paint: draw.bind(null, c, cover),
    dispose() {
      canvas.width = canvas.height = 1
      cover.width = cover.height = 1
    },
  }
}
