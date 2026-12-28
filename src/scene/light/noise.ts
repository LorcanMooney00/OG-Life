import { Mesh } from '../geometry'

export const noise = `
uniform sampler2D noises;

const float STAIN = 1.5;    // Wood: how much the depth of the stain wanders.
const float STREAK = .5;    // Wood: darker and lighter lines along the grain.
const float FIGURE = .9;    // Wood: how much the print itself comes and goes.
const float DYE = .7;       // Leather: uneven colour.
const float WEAR = .55;     // Leather: how pale the edges have rubbed.
const float MOTTLE = .12;   // Paper: cloudiness.
const float FIBRE = .05;    // Paper: threads.
const float STRATA = .6;    // The block of pages, seen from the side.
const float TARNISH = .25;  // Brass that has gone dull.
const float GLAZE = .5;     // The pot, and anything else plain.

// Different at every pixel of the screen, to hide banding and shadow steps.
float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

// Small differences in the material that no two places share.
void weather(inout Surface s){
  float loose = 1. - settle;
  // The artwork's own pixels, so marks are as wide as they are tall.
  vec2 p = st / texel;
  if (kind == WOOD) {
    vec4 n = loose * (texture(noises, st * vec2(.19, .43)) - .5);
    vec3 plain = colour * vec3(.18, .066, .022);
    s.base = max(mix(plain, s.base, 1. + FIGURE * n.a), 0.);
    s.base *= (1. + STAIN * n.r * vec3(.92, 1.02, 1.12)) * (1. + STREAK * n.b);
  } else if (kind == LEATHER) {
    vec4 n = texture(noises, p * .0008 + colour.xy * 9.) - .5;
    vec2 rub = exp(-min(st, 1. - st) / texel / 12.);
    float worn = clamp((rub.x + rub.y) * smoothstep(-.15, .2, n.a), 0., 1.) * WEAR;
    s.base *= 1. + DYE * n.r + .3 * n.a * (s.height - .48);
    s.base = mix(s.base, s.base * 1.9 + .02, worn);
    s.height = mix(s.height, .8, worn);
  } else if (kind == PAPER && loose > 0.) {
    // Skipped at the end, when paper fills the screen and none of this is left.
    vec4 n = texture(noises, p * .0062) - .5;
    s.base *= 1. + loose * (MOTTLE * n.r * vec3(.8, 1., 1.3) + FIBRE * n.b);
  } else if (kind == EDGES) {
    vec4 n = texture(noises, st * vec2(.0016, .011)) - .5;
    s.base *= 1. + loose * grainScale * (STRATA * n.b + .4 * n.r);
  } else if (kind == BRASS) {
    vec4 n = texture(noises, st * vec2(3.6, 2.3)) - .5;
    s.gold = 1. - TARNISH * smoothstep(-.05, .3, n.a);
    s.base *= vec3(.62, .5, .38);
  } else if (kind == PLAIN) {
    vec4 n = texture(noises, st * vec2(1., .6) + colour.xy * 9.) - .5;
    s.base *= 1. + loose * (GLAZE * n.r * vec3(.9, 1., 1.25) + .16 * n.b);
  }
}
`

/** Side of the noise tile, in pixels. It repeats without a seam. */
const NOISE = 256
const HALF = NOISE / 2

/**
 * One tile of noise, made on the device rather than downloaded. Each channel
 * averages about a half: red is broad cloud, green is fine grain, blue is
 * fibres running along x, and alpha is patchy wear.
 *
 * The first picture waits for this. So it is all in whole numbers and goes row
 * by row through small functions, which browsers soon learn to run fast. A
 * shader would be slower still, because it has to be compiled first.
 */
function noiseTile() {
  // Chosen for even clouds, with no dark side and no stripes.
  let seed = 260
  /** From -1024 to 1023, and the same on every device. */
  const random = () => {
    seed = (seed * 1021 + 4457) & 0xfffff
    return (seed >> 9) - 1024
  }
  /** Eases a step of 0 to 256, so no edge shows between two bumps. */
  const soften = (n: number) => {
    const t = n / 256
    return (t * t * t * (t * (6 * t - 15) + 10) * 256) | 0
  }
  /** Adds one row of bumps. */
  const fill = (
    field: Int16Array,
    from: number,
    across: Int16Array,
    sides: Int16Array,
  ) => {
    for (let x = 0, i = from; x < across.length; x += 3, i++) {
      const c = across[x]
      const s = across[x + 1]
      const a = ((sides[c] * s) >> 8) + sides[c + 1]
      const b = ((sides[c + 2] * (s - 256)) >> 8) + sides[c + 3]
      field[i] += a + (((b - a) * across[x + 2]) >> 8)
    }
  }
  /** Adds `w` by `h` bumps to a field. Each `halved` makes them half as tall. */
  const bumps = (
    field: Int16Array,
    cols: number,
    w: number,
    h: number,
    halved: number,
  ) => {
    const rows = field.length / cols
    // Which way the ground leans at each corner. A leaning corner is always at
    // height 0, so bumps fall between the corners and the grid stays hidden.
    const slopes = new Int16Array(w * h * 2)
    for (let i = 0; i < slopes.length; i++) slopes[i] = random() >> halved
    const left = random() & 255
    const top = random() & 255
    // For each column: the corner to its left, how far past it, and the ease.
    const across = new Int16Array(cols * 3)
    for (let x = 0; x < cols; x++) {
      const at = (((x * w * 256) / cols) | 0) + left
      across[x * 3] = ((at >> 8) % w) * 2
      across[x * 3 + 1] = at & 255
      across[x * 3 + 2] = soften(at & 255)
    }
    // The lean and the height where this row crosses each line of corners.
    const sides = new Int16Array(w * 2 + 2)
    for (let y = 0; y < rows; y++) {
      const at = (((y * h * 256) / rows) | 0) + top
      const t = at & 255
      const e = soften(t)
      const upper = ((at >> 8) % h) * w * 2
      const lower = (((at >> 8) + 1) % h) * w * 2
      for (let c = 0; c <= w; c++) {
        const n = (c % w) * 2
        const p = slopes[upper + n]
        const q = (slopes[upper + n + 1] * t) >> 8
        const r = (slopes[lower + n + 1] * (t - 256)) >> 8
        sides[c * 2] = p + (((slopes[lower + n] - p) * e) >> 8)
        sides[c * 2 + 1] = q + (((r - q) * e) >> 8)
      }
      fill(field, y * cols, across, sides)
    }
  }
  /** Reads a field between its pixels. Positions are in sixteenths of one. */
  const read = (field: Int16Array, cols: number, x: number, y: number) => {
    const all = field.length - 1
    const top = ((y >> 4) * cols) & all
    const low = (top + cols) & all
    const left = (x >> 4) & (cols - 1)
    const right = (left + 1) & (cols - 1)
    const a = x & 15
    const b = y & 15
    const p = field[top + left] * (16 - a) + field[top + right] * a
    const q = field[low + left] * (16 - a) + field[low + right] * a
    return (p * (16 - b) + q * b) >> 8
  }

  const cloud = new Int16Array(HALF * HALF)
  bumps(cloud, HALF, 4, 4, 0)
  bumps(cloud, HALF, 9, 9, 1)
  bumps(cloud, HALF, 21, 21, 2)
  const patch = new Int16Array(HALF * HALF)
  bumps(patch, HALF, 7, 7, 0)
  bumps(patch, HALF, 17, 17, 1)
  const fibre = new Int16Array(64 * NOISE)
  bumps(fibre, 64, 4, 43, 0)
  bumps(fibre, 64, 9, 91, 1)
  const grain = new Int16Array(NOISE * NOISE)
  bumps(grain, NOISE, 27, 27, 0)

  // Cloud and patches push each other about, which curls them like smoke. They
  // are soft enough to do that at half size.
  const red = new Int16Array(HALF * HALF)
  const alpha = new Int16Array(HALF * HALF)
  const curl = (y: number) => {
    for (let x = 0, i = y * HALF; x < HALF; x++, i++) {
      const push = (patch[i] * 3) >> 4
      const r = read(cloud, HALF, x * 16 + push, y * 16 - push)
      red[i] = r
      alpha[i] = read(patch, HALF, x * 16 + (r >> 3), y * 16 + (r >> 3))
    }
  }
  for (let y = 0; y < HALF; y++) curl(y)

  const data = new Uint8ClampedArray(NOISE * NOISE * 4)
  const paint = (y: number) => {
    for (let x = 0, i = y * NOISE * 4; x < NOISE; x++, i += 4) {
      const r = read(red, HALF, x * 8, y * 8)
      const a = read(alpha, HALF, x * 8, y * 8)
      const b = read(fibre, 64, x * 4, y * 16 + (r >> 3))
      // The grain over itself at half the size, for a second, finer layer.
      const finer =
        ((y * 2 + 31) & (NOISE - 1)) * NOISE + ((x * 2 + 77) & (NOISE - 1))
      const g = grain[y * NOISE + x] * 2 + grain[finer]
      data[i] = 128 + ((r * 38) >> 8)
      data[i + 1] = 128 + ((g * 23) >> 8)
      data[i + 2] = 128 + ((b * 55) >> 8)
      data[i + 3] = 128 + ((a * 45) >> 8)
    }
  }
  for (let y = 0; y < NOISE; y++) paint(y)
  return data
}

/** The same as a texture, which repeats. */
export function noiseTexture(gl: WebGL2RenderingContext) {
  const noises = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, noises)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    NOISE,
    NOISE,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    noiseTile(),
  )
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  )
  return noises
}

/**
 * The desk, whose grain wanders. The print repeats, so each row of it starts
 * further along than the one below, and bends on its way across.
 */
export function deskMesh(far: number, size: number) {
  return new Mesh().grid(96, 1, (u, v) => {
    const x = (2 * u - 1) * far
    const y = (2 * v - 1) * far
    const along = x / size
    const wander =
      0.09 * Math.sin(1.4 * along + 0.6) + 0.03 * Math.sin(3.9 * along)
    return [[x, y, 0], [0, 0, 1], along + (0.35 * y) / size, y / size + wander]
  })
}
