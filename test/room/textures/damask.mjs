/* The wallpaper over the rail: node damask.mjs <out.webp> [preview.png]

A damask: the same silk all over, woven another way where the motif is, which is a little
raised as well. damask-motif.js draws that, in Chrome. Here it becomes a height and its
slopes. */
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

// The project itself does without playwright-core, so make.sh says where there is one.
const { chromium } = createRequire(process.env.PLAYWRIGHT + '/')(
  'playwright-core',
)

const [out, preview] = process.argv.slice(2)
const [WIDE, HIGH] = [512, 1024]
const QUALITY = 82

/** In the page: the tile, as red and green for its slope to the right and downwards, and blue
 * for how much of the motif there is. Each is 128 in the middle of it all. */
function woven([wide, high]) {
  const fine = 2
  const [w, h] = [wide * fine, high * fine]
  const tile = new OffscreenCanvas(w, h).getContext('2d')
  tile.scale(w / 200, w / 200)
  // Every second column hangs half as far down.
  for (const layer of globalThis.layers)
    for (let i = -1; i <= 3; i++)
      for (let j = -1; j <= 3; j++) {
        if ((i + j) % 2) continue
        tile.save()
        tile.translate(100 * i, 200 * j)
        layer(tile)
        tile.restore()
      }
  const dots = tile.getImageData(0, 0, w, h).data
  const flat = Float32Array.from(
    { length: w * h },
    (_, i) => dots[4 * i + 3] / 255,
  )

  /** Softens it by so many dots, and goes round at its edges. */
  const blur = (a, size) => {
    const reach = Math.ceil(3 * size)
    const kernel = Array.from({ length: 2 * reach + 1 }, (_, i) =>
      Math.exp(-((i - reach) ** 2) / (2 * size * size)),
    )
    const all = kernel.reduce((sum, n) => sum + n)
    const pass = (from, dx, dy) =>
      from.map((_, i) => {
        const [x, y] = [i % w, Math.floor(i / w)]
        let sum = 0
        for (let k = -reach; k <= reach; k++)
          sum +=
            kernel[k + reach] *
            from[((y + k * dy + h) % h) * w + ((x + k * dx + w) % w)]
        return sum / all
      })
    return pass(pass(a, 1, 0), 0, 1)
  }
  // An edge that is pressed into the paper, and leaves that are a little round.
  const [near, broad] = [blur(flat, 3), blur(flat, 9)]
  const height = near.map((n, i) => 0.55 * n + 0.45 * broad[i] * n)
  // The threads shine most where a leaf is highest.
  const soft = blur(flat, 1).map((n, i) => n * (0.62 + 0.5 * broad[i]))

  const each = (value) =>
    Float32Array.from({ length: wide * high }, (_, i) => {
      const [x, y] = [(i % wide) * fine, Math.floor(i / wide) * fine]
      return (
        (value(x, y) +
          value(x + 1, y) +
          value(x, y + 1) +
          value(x + 1, y + 1)) /
        4
      )
    })
  const at = (a, x, y) => a[((y + h) % h) * w + ((x + w) % w)]
  const right = each((x, y) => at(height, x + 1, y) - at(height, x - 1, y))
  const down = each((x, y) => at(height, x, y + 1) - at(height, x, y - 1))
  const much = each((x, y) => at(soft, x, y))
  const mean = much.reduce((sum, n) => sum + n) / much.length
  const steep = [...right, ...down].map(Math.abs).sort((a, b) => a - b)
  const most = steep[Math.floor(steep.length * 0.997)]
  return {
    mean,
    channels: [
      [...right].map((n) => Math.max(-1, Math.min(1, n / most)) * 110),
      [...down].map((n) => Math.max(-1, Math.min(1, n / most)) * 110),
      [...much].map((n) => (n - mean) * 180),
    ],
  }
}

/** In the page: a picture as a png, moved by so much. */
function packed([wide, high, channels, off]) {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = [wide, high]
  const pen = canvas.getContext('2d')
  const dots = pen.createImageData(wide, high)
  for (let i = 0; i < wide * high; i++) {
    for (const c of [0, 1, 2])
      dots.data[4 * i + c] = 128 + channels[c][i] + off[c]
    dots.data[4 * i + 3] = 255
  }
  pen.putImageData(dots, 0, 0)
  return canvas.toDataURL('image/png').split(',')[1]
}

/** In the page: the mean of each channel of a finished file. */
async function meanOf(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  const { width, height } = image
  const pen = new OffscreenCanvas(width, height).getContext('2d')
  pen.drawImage(image, 0, 0)
  const { data } = pen.getImageData(0, 0, width, height)
  const sum = [0, 0, 0]
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i]
  return sum.map((n) => n / (width * height))
}

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.addScriptTag({
  content: readFileSync(new URL('damask-motif.js', import.meta.url), 'utf8'),
})
const { mean, channels } = await page.evaluate(woven, [WIDE, HIGH])
const raw = out + '.png'
let off = [0, 0, 0]
let got
for (let i = 0; i < 8; i++) {
  const png = await page.evaluate(packed, [WIDE, HIGH, channels, off])
  writeFileSync(raw, Buffer.from(png, 'base64'))
  execFileSync('cwebp', [
    ...['-quiet', '-q', String(QUALITY), '-m', '6', '-sharp_yuv', '-sns', '0'],
    ...[raw, '-o', out],
  ])
  const file = readFileSync(out).toString('base64')
  got = await page.evaluate(meanOf, 'data:image/webp;base64,' + file)
  if (got.every((n) => Math.abs(n - 128) < 0.1)) break
  off = off.map((n, c) => n + 128 - got[c])
}
if (preview) writeFileSync(preview, readFileSync(raw))
rmSync(raw)
await browser.close()
console.log('mean', got, 'so much is motif', mean)
