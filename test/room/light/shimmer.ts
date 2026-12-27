/** In how many places of a dot the same picture is drawn, across and down. */
const STEPS = 4
/** How much brighter that is shown than it is. */
const MORE = 10

/**
 * Where a picture would shimmer while the reader moves: `show` draws it, shifted by so many
 * dots. That is done all over a dot. What is drawn as it should be hardly differs from the
 * mean of all of those, but whatever is finer than a dot comes and goes. Gives that as a
 * picture, and how much of it there is in each of nine rows from the top, in steps of 255.
 */
export function shimmer(
  canvas: HTMLCanvasElement,
  show: (across: number, down: number) => void,
) {
  const { width, height } = canvas
  const copy = new OffscreenCanvas(width, height).getContext('2d', {
    willReadFrequently: true,
  })!
  const drawn = (across: number, down: number) => {
    show(across, down)
    copy.drawImage(canvas, 0, 0)
    return copy.getImageData(0, 0, width, height).data
  }
  const mean = new Float32Array(width * height)
  const lit = (all: Uint8ClampedArray, i: number) =>
    0.3 * all[4 * i] + 0.6 * all[4 * i + 1] + 0.1 * all[4 * i + 2]
  const part = (n: number) => (n + 0.5) / STEPS - 0.5
  for (let x = 0; x < STEPS; x++)
    for (let y = 0; y < STEPS; y++) {
      const all = drawn(part(x), part(y))
      for (let i = 0; i < mean.length; i++) mean[i] += lit(all, i) / STEPS ** 2
    }
  const one = drawn(0, 0)
  const map = copy.createImageData(width, height)
  const rows = Array<number>(9).fill(0)
  for (let i = 0; i < mean.length; i++) {
    const off = Math.abs(lit(one, i) - mean[i])
    map.data.fill(off * MORE, 4 * i, 4 * i + 3)
    map.data[4 * i + 3] = 255
    rows[Math.floor((i / mean.length) * 9)] += (off ** 2 * 9) / mean.length
  }
  const page = document.createElement('canvas')
  Object.assign(page, { width, height })
  page.getContext('2d')!.putImageData(map, 0, 0)
  return { picture: page.toDataURL(), rows: rows.map(Math.sqrt) }
}
