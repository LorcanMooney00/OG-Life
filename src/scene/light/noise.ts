/** Side of the noise tile, in pixels. It repeats without a seam. */
export const NOISE = 256

/**
 * One tile of noise, made on the device rather than downloaded. Each channel
 * averages about a half: red is broad cloud, green is fine grain, blue is
 * fibres running along x, and alpha is patchy wear.
 */
export function noiseTile() {
  const data = new Uint8Array(NOISE * NOISE * 4)
  const hash = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 69069
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
  }
  const ease = (t: number) => t * t * (3 - 2 * t)
  const value = (u: number, v: number, w: number, h: number, seed: number) => {
    const [x, y] = [u * w, v * h]
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [a, b] = [ease(x - i), ease(y - j)]
    const corner = (p: number, q: number) =>
      hash((i + p) % w, (j + q) % h, seed)
    const top = corner(0, 0) * (1 - a) + corner(1, 0) * a
    const low = corner(0, 1) * (1 - a) + corner(1, 1) * a
    return top * (1 - b) + low * b
  }
  const layers = (
    u: number,
    v: number,
    w: number,
    h: number,
    count: number,
    seed: number,
  ) => {
    let [sum, total, size] = [0, 0, 1]
    for (let i = 0; i < count; i++, size /= 2) {
      sum += size * value(u, v, w << i, h << i, seed + i)
      total += size
    }
    return sum / total
  }
  for (let y = 0, at = 0; y < NOISE; y++)
    for (let x = 0; x < NOISE; x++) {
      const [u, v] = [x / NOISE, y / NOISE]
      data[at++] = 255 * layers(u, v, 4, 4, 4, 1)
      data[at++] = 255 * layers(u, v, 32, 32, 3, 11)
      data[at++] = 255 * layers(u, v, 4, 64, 2, 21)
      data[at++] = 255 * layers(u, v, 7, 7, 3, 31)
    }
  return data
}

export const noise = `
uniform sampler2D noises;

// Different at every pixel of the screen, to hide banding and shadow steps.
float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

// Small differences in the material that no two places share.
void weather(inout Surface s){}
`
