import { BARE } from '../bricks/palette'
import { plate } from '../bricks/plate'
import { STRIDE, type Mesh, type Point } from '../geometry'
import { rayOf } from '../eyes'
import type { Frame, Item, Program, Stage } from '../renderer'
import { GLASS, GLOW, PAPER, SNOW, WINDOW } from '../kinds'
import { Sheets } from './sheet'
import { along } from './surface'

/** The strengths to tune. Lengths are in the scene's own units. */
const tuning = {
  /** How wide the lamp is for its distance: softness gained per step away. */
  LAMP: 0.1875,
  /** Limits on that softness. */
  SHARPEST: 1.4,
  WIDEST: 34,
  /** How far off the surface to look from, and how much height to ignore. */
  LIFT: 0.4,
  SLACK: 0.2,
  /**
   * Also ignore things this much lower than whatever casts the shadow, or a
   * round spine would shade itself.
   */
  LOW: 0.1,
  /** How far apart to read when looking straight at the lamp. */
  AHEAD: 3,
}
/** Something tall matters less the further to the side it stands. */
const TAPER = 0.1
/** Spots across the map. */
const SIZE = { phone: 1024, other: 2048 }
/** Squares across the small map of how high things stand. */
const CELLS = 128
/** How much a look has to go down at the least, or it would never get there. */
const FLAT = 0.05
/** The view from the lamp is only moved in steps, so its edges hold still. */
const STEP = 32

const vertex = `#version 300 es
${along}
layout(location=0) in vec3 position;
uniform vec4 model[4], light[4];
void main(){
  vec4 world = ALONG(model, position) + model[3];
  gl_Position = ALONG(light, world) + light[3];
}`

const fragment = `#version 300 es
void main(){}`

/**
 * One of the jobs in `whole`: how high things stand, in two steps. First, with
 * `side` set, the highest and lowest thing in each square of the lamp's view,
 * reading every other spot, which is close enough for anything wider than a
 * hair. Then the same for the squares around it, as far as the softest shadow
 * reaches.
 */
export const survey = `
uniform ivec2 along;
uniform int side, count;
uniform float fall;

vec4 survey(){
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(source, 0) - 1;
  vec2 best = vec2(0, 1);
  int steps = side > 0 ? 32 : count * 2 + 1;
  for (int i = 0; i < steps; i++) {
    ivec2 spot = side > 0 ? here * side + ivec2(i & 7, (i >> 3) * 2 + (i & 1)) * side / 8 : here + along * (i - count);
    vec2 h = texelFetch(source, clamp(spot, ivec2(0), last), 0).rg;
    float far = side > 0 ? 0. : max(abs(float(i - count)) - 1., 0.);
    // Rounded outwards, so nothing is missed.
    if (side > 0) h = 1. - h.r + vec2(.49, -.49) / 1023.;
    best = vec2(max(best.x, h.x - far * far * fall), min(best.y, h.y));
  }
  return vec4(best, 0, 1);
}
`

export type Box = [low: Point, high: Point]

/** The box a shape fits in. */
export function around({ data }: Mesh): Box {
  const low: Point = [Infinity, Infinity, Infinity]
  const high: Point = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < data.length; i += STRIDE)
    for (let axis = 0; axis < 3; axis++) {
      const n = data[i + axis]
      if (n < low[axis]) low[axis] = n
      if (n > high[axis]) high[axis] = n
    }
  return [low, high]
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** What lets the light through. */
const CLEAR = [WINDOW, GLASS, GLOW, SNOW]

/** A patch of the map, and the heights found over it. */
class Patch {
  low = [Infinity, Infinity, Infinity]
  high = [-Infinity, -Infinity, -Infinity]
  clear() {
    this.low.fill(Infinity)
    this.high.fill(-Infinity)
  }
  add({ low, high }: Patch) {
    for (let i = 0; i < 3; i++) {
      this.low[i] = Math.min(this.low[i], low[i])
      this.high[i] = Math.max(this.high[i], high[i])
    }
  }
  /** Keeps only the ground both share. */
  trim({ low, high }: Patch) {
    for (let i = 0; i < 2; i++) {
      this.low[i] = Math.max(this.low[i], low[i])
      this.high[i] = Math.min(this.high[i], high[i])
    }
  }
  get empty() {
    return !(this.low[0] < this.high[0] && this.low[1] < this.high[1])
  }
}

/** The scene seen from the lamp: whatever it cannot see is in shadow. */
export class Shadows {
  readonly map: WebGLTexture
  readonly programs: Program[]
  private stage: Stage
  private program: Program
  private size: number
  private target: WebGLFramebuffer
  private compare: WebGLSampler
  private small: { map: WebGLTexture; target: WebGLFramebuffer }[]
  private sheets = new Sheets()

  constructor(stage: Stage) {
    this.stage = stage
    const { gl } = stage
    this.size = stage.phone ? SIZE.phone : SIZE.other
    this.map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      gl.DEPTH_COMPONENT16,
      this.size,
      this.size,
    )
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    this.target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.map,
      0,
    )
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    // The same map is read twice: raw depths, and filtered comparisons.
    this.compare = gl.createSampler()
    for (const [name, value] of [
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.samplerParameteri(this.compare, name, value)

    this.small = [0, 1].map(() => {
      const map = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, map)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, CELLS, CELLS)
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value)
      const target = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        map,
        0,
      )
      return { map, target }
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.program = stage.program(vertex, fragment)
    this.programs = [this.program]
  }

  /** Runs before the picture is drawn. */
  draw(frame: Frame) {
    const { items, eye, width, height, lamp, view } = frame
    const { gl } = this.stage
    this.away = view.apart?.part ?? 0
    this.sheets.lay(items, lamp)
    const takes = ({ shelter = 0 }: Item) => shelter < 1
    // Once the desk takes shadows, the shelf listed before it is out of sight.
    const desk = items.findIndex((item) => item.casts === false && takes(item))
    // Pages have no use for the map, and leaves throw theirs without it.
    const near = items.filter(
      ({ solid, kind }, i) =>
        i >= desk && solid.count && kind !== PAPER && !CLEAR.includes(kind),
    )
    // The map lies flat on the desk, or stands up facing the reader. Anything
    // level with it is then the same depth all over, and cannot shade itself.
    const m = items[desk]?.model
    const x: Point = m ? [m[0], m[1], m[2]] : [1, 0, 0]
    const y: Point = m ? [m[4], m[5], m[6]] : [0, 1, 0]
    const z: Point = m ? [m[8], m[9], m[10]] : [0, 0, 1]
    const from: Point = m ? [m[12], m[13], m[14]] : [0, 0, 0]
    const steep = dot(z, lamp)
    const slant = (axis: Point, lean: number): Point => [
      axis[0] - z[0] * lean,
      axis[1] - z[1] * lean,
      axis[2] - z[2] * lean,
    ]
    const across = slant(x, dot(x, lamp) / steep)
    const along = slant(y, dot(y, lamp) / steep)
    // Where the lamp puts the shadow of a point, and how high the point is.
    const land = [across, along, z]
    const cover = ({ solid, model: t }: Item, patch: Patch) => {
      const [low, high] = solid.box
      for (let i = 0; i < 3; i++) {
        const axis = land[i]
        patch.low[i] = patch.high[i] =
          axis[0] * (t[12] - from[0]) +
          axis[1] * (t[13] - from[1]) +
          axis[2] * (t[14] - from[2])
        for (let k = 0; k < 3; k++) {
          const n =
            axis[0] * t[k * 4] + axis[1] * t[k * 4 + 1] + axis[2] * t[k * 4 + 2]
          patch.low[i] += Math.min(n * low[k], n * high[k])
          patch.high[i] += Math.max(n * low[k], n * high[k])
        }
      }
    }
    const reader = land.map((axis) => axis[2] * eye - dot(axis, from))
    const corners = [0, width, 0, width].map((left, i) => {
      const ray = rayOf(frame, [left, i < 2 ? 0 : height])
      // Whoever looks along the wall, or away from it, sees all of it on that side.
      const steep = Math.min(dot(z, ray), -FLAT)
      return land.map((axis) => dot(axis, ray) / steep)
    })
    // The part of the map the reader can see between two heights.
    const seen = (from: number, to: number, patch: Patch) => {
      patch.clear()
      for (let n = 0; n < 8; n++) {
        const h = n < 4 ? from : to
        const drop = Math.min(h, reader[2] * 0.8) - reader[2]
        for (let i = 0; i < 2; i++) {
          const at = reader[i] + drop * corners[n % 4][i]
          patch.low[i] = Math.min(patch.low[i], at)
          patch.high[i] = Math.max(patch.high[i], at)
        }
      }
    }

    // These two are for one thing after the other, as there are many in each picture.
    const patch = new Patch()
    const sight = new Patch()
    const thrown = new Patch()
    const shown = new Patch()
    const casters: Item[] = []
    for (const item of near) {
      cover(item, patch)
      if (item.casts !== false) {
        casters.push(item)
        thrown.add(patch)
      }
      if (!takes(item)) continue
      seen(patch.low[2], patch.high[2], sight)
      patch.trim(sight)
      if (!patch.empty) shown.add(patch)
    }
    // Only what can be seen, and only where a shadow could fall on it.
    const fit = new Patch()
    fit.add(shown)
    fit.trim(thrown)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.size, this.size)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    // With nothing to draw, empty maps leave everything lit.
    if (fit.empty) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.small[0].target)
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const low = [0, 1].map((i) => Math.floor(fit.low[i] / STEP - 0.25) * STEP)
    const wide = [0, 1].map(
      (i) => Math.ceil(fit.high[i] / STEP + 0.25) * STEP - low[i],
    )
    const top = Math.max(thrown.high[2], shown.high[2]) + 4
    const tall = top - shown.low[2] + 4

    const [u, v, w] = [2 / wide[0], 2 / wide[1], -2 / tall]
    const matrix = new Float32Array([
      ...[across[0] * u, along[0] * v, z[0] * w, 0],
      ...[across[1] * u, along[1] * v, z[1] * w, 0],
      ...[across[2] * u, along[2] * v, z[2] * w, 0],
      -(dot(across, from) + low[0]) * u - 1,
      -(dot(along, from) + low[1]) * v - 1,
      -(dot(z, from) + top) * w - 1,
      1,
    ])
    gl.useProgram(this.program.program)
    gl.uniform4fv(this.program.at('light'), matrix)
    this.stage.shapes(casters, this.program)

    // The round face of the lamp, as its light spreads over the map.
    const flat = Math.hypot(lamp[0], lamp[2])
    const right: Point = [lamp[2] / flat, 0, -lamp[0] / flat]
    const up: Point = [
      lamp[1] * right[2],
      lamp[2] * right[0] - lamp[0] * right[2],
      -lamp[1] * right[0],
    ]
    this.matrix = matrix
    this.reach = tall / steep
    this.disc = new Float32Array([
      dot(across, right) / wide[0],
      dot(along, right) / wide[1],
      dot(across, up) / wide[0],
      dot(along, up) / wide[1],
    ])
    const [a, b, c, d] = this.disc
    this.edge = [
      0.5 + tuning.WIDEST * Math.hypot(a, c),
      0.5 + tuning.WIDEST * Math.hypot(b, d),
    ]
    this.ground = new Float32Array([
      ...x.map((n) => n * wide[0]),
      ...y.map((n) => n * wide[1]),
    ])
    this.look([
      [wide[0] / CELLS, Math.hypot(dot(across, right), dot(across, up))],
      [wide[1] / CELLS, Math.hypot(dot(along, right), dot(along, up))],
    ])
  }

  /**
   * Notes how high things stand around each spot. Pixels with nothing near them
   * can then skip the rest, and neighbours agree on how soft a shadow is.
   */
  private look(axes: [cell: number, stretch: number][]) {
    const { gl } = this.stage
    const { small } = this
    gl.viewport(0, 0, CELLS, CELLS)
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].target)
    const whole = this.stage.whole('survey')
    this.stage.texture(whole, 3, 'source', this.map)
    gl.uniform1i(whole.at('side'), this.size / CELLS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.uniform1i(whole.at('side'), 0)
    axes.forEach(([cell, stretch], i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[1 - i].target)
      this.stage.texture(whole, 3, 'source', small[i].map)
      gl.uniform2i(whole.at('along'), 1 - i, i)
      gl.uniform1i(
        whole.at('count'),
        Math.ceil((tuning.WIDEST * stretch) / cell) + 1,
      )
      gl.uniform1f(
        whole.at('fall'),
        (TAPER * (cell / stretch) ** 2) / this.reach,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private matrix = new Float32Array(16)
  private ground = new Float32Array(6)
  private disc = new Float32Array(4)
  private edge = [1, 1]
  private reach = 1
  private away = 0

  /** Hands the main picture what `shade` reads. */
  bind(main: Program) {
    const { gl } = this.stage
    gl.uniform4fv(main.at('light'), this.matrix)
    gl.uniform3fv(main.at('mapAxes'), this.ground)
    gl.uniform4fv(main.at('mapDisc'), this.disc)
    gl.uniform2fv(main.at('mapEdge'), this.edge)
    gl.uniform1f(main.at('reach'), this.reach)
    gl.uniform1f(main.at('away'), this.away)
    this.stage.texture(main, 3, 'depths', this.map)
    this.stage.texture(main, 4, 'shadows', this.map)
    this.stage.texture(main, 8, 'heights', this.small[0].map)
    gl.bindSampler(4, this.compare)
    this.sheets.bind(main, this.stage)
  }

  release() {
    this.stage.gl.bindSampler(4, null)
  }
}

export const shadow = `
${Object.entries(tuning)
  .map(([name, value]) => `const float SHADE_${name} = ${value.toFixed(4)};`)
  .join('\n')}
uniform highp sampler2D depths, heights;
uniform sampler2DShadow shadows;
uniform vec3 mapAxes[2]; // One step across and along the map, in the scene.
uniform vec4 mapDisc;    // The face of the lamp laid over the map: its width, then its height.
uniform vec2 mapEdge;    // How far from the middle of the map its shadows can reach.

// Where to read a soft shadow. Each set is used four times, a quarter turn
// apart, by the four pixels of a block. The first four spots ring the edge, so
// if they all agree there is nothing more to find.
#ifdef PHONE
const float SHADE_SIZE = ${SIZE.phone}.;
const int SHADE_SPOTS = 8;
const vec2 SHADE_SPOT[SHADE_SPOTS] = vec2[](vec2(.94, 0), vec2(.665, .665), vec2(-.398, -.379), vec2(.413, -.066),
  vec2(-.742, .3), vec2(-.358, .736), vec2(.177, -.188), vec2(.651, .053));
#else
const float SHADE_SIZE = ${SIZE.other}.;
const int SHADE_SPOTS = 12;
const vec2 SHADE_SPOT[SHADE_SPOTS] = vec2[](vec2(.94, 0), vec2(.665, .665), vec2(-.542, -.049), vec2(.233, -.276),
  vec2(-.455, -.247), vec2(.161, .056), vec2(.44, .548), vec2(-.234, -.487),
  vec2(.743, -.125), vec2(.182, -.783), vec2(-.348, -.789), vec2(-.422, .72));
#endif

// The average over a block of four pixels, which are always worked out together.
// Some phones only compare one row and one column, so there it is of those three.
// \`fold\` is how much each pixel counts, and turns their difference into a sum.
vec2 pooled(vec2 v, vec2 fold, bool whole){
  vec2 row = dFdx(v * fold.x), column = dFdy((whole ? row : v) * fold.y);
  return whole ? column : row + column;
}
float pooled(float v, vec2 fold, bool whole){
  float row = dFdx(v * fold.x), column = dFdy((whole ? row : v) * fold.y);
  return whole ? column : row + column;
}

${plate}
// Whether light from one spot on the lamp gets here.
float peek(int i, vec3 p, vec3 wide, vec3 tall){
  return textureLod(shadows, p + wide * SHADE_SPOT[i].x + tall * SHADE_SPOT[i].y, 0.);
}

// Wide shadows far from what casts them, crisp ones where things touch. Call it
// for every pixel of a shape: it compares each with its neighbours.
float mapped(vec3 n){
  float up = dot(n, lamp);
  vec3 off = at + n * SHADE_LIFT, p = (ALONG(light, off) + light[3]).xyz * .5 + .5;
  // How the surface slopes away under the spots, so it does not shade itself.
  vec2 slope = vec2(dot(n, mapAxes[0]), dot(n, mapAxes[1])) / (reach * max(up, .03));
  float slack = dot(abs(slope), vec2(1.5 / SHADE_SIZE)) + SHADE_SLACK / reach;

  // Most places have nothing standing over them, or lie deep in shadow.
  vec2 near = textureLod(heights, p.xy, 0.).rg - 1. + p.z;
  bool dark = up < .01 || near.y > slack + length(vec2(dot(slope, mapDisc.xy), dot(slope, mapDisc.zw))) * SHADE_WIDEST;
  // Past the map nothing can throw a shadow, and reading there would only repeat
  // whatever is at its edge.
  bool sure = dark || near.x < SHADE_SLACK / reach + 1. / 1023. || any(greaterThan(abs(p.xy - .5), mapEdge));
  float lit = dark ? 0. : 1.;

  // Which way the other pixels of this block lie. The four share what they
  // find, so if one has to look they all do.
  vec2 place = fract(gl_FragCoord.xy * .5) - .5;
  vec2 side = -sign(place * vec2(dFdx(place.x), dFdy(place.y)));
  float turned = side.x * side.y;
  bool whole = abs(dFdy(dFdx(turned))) > .5;
  // With three of them, one is in the row and in the column, so it counts half
  // in each. The one in neither only shows what they find. \`part\` is 1 for being
  // in the column and in the row, and -1 for not.
  vec2 part = whole ? vec2(0) : side * vec2(dFdy(turned), dFdx(turned)) * -.5;
  vec2 fold = -side * (whole ? .5 : part.x + part.y > 1. ? 1. / 6. : 1. / 3.);
  // Light skimming a surface fades out before the surface turns away from it.
  float skim = smoothstep(0., .15, up);
  // The whole block stops here or none of it does, so comparing is still safe.
  if (pooled(sure ? 0. : 1., fold, whole) < .1) return pooled(lit, fold, whole) * skim;

  // Neighbouring blocks look in very different directions, so what one misses
  // the next one finds, and the eye sees their average.
  ivec2 block = ivec2(gl_FragCoord.xy + min(side, 0.)) >> 1, mixed = ivec2(block.x ^ block.y, block.y);
  ivec2 bits = (mixed & 1) * 4 + (mixed >> 1 & 1);
  float turn = float(bits.x * 2 + bits.y);
  vec2 way = normalize(vec2(16. - turn, turn)) * .70710678;
  vec2 spin = side * way.x + vec2(-side.y, side.x) * way.y;
  // Three of them look a third of a turn apart, or one side of the lamp would be
  // missing and the long shadow of a shelf would break up into dots.
  float aside = (part.x - part.y) * .5 * turned;
  spin = mix(spin, spin * .8660254 + vec2(-spin.y, spin.x) * .5 * aside, abs(aside));
  vec4 disc = mapDisc * spin.x + vec4(mapDisc.zw, -mapDisc.xy) * spin.y;
  vec2 lean = vec2(dot(slope, disc.xy), dot(slope, disc.zw));

  // How far off the thing straight ahead is. With nothing ahead, go by the
  // tallest thing near.
  float gap = (p.z + lean.x * SHADE_AHEAD - slack - textureLod(depths, p.xy + disc.xy * SHADE_AHEAD, 0.).r) * reach;
  // A bare plate skips whatever is too near. This is asked only here, as any choice
  // further up makes the whole shelf dearer.
  if (isPlate()) {
    float over = leftOut();
    gap -= over;
    p.z -= over / reach;
  }
  vec2 ahead = pooled(gap > 0. ? vec2(gap, 1) : vec2(0), fold, whole);
  gap = ahead.x + (1. - ahead.y) * max(near.x, 0.) * reach;
  float radius = clamp(gap * SHADE_LAMP, SHADE_SHARPEST, SHADE_WIDEST);
  vec3 wide = vec3(disc.xy, lean.x) * radius, tall = vec3(disc.zw, lean.y) * radius;
  p.z -= slack + SHADE_LOW * gap / reach;
  lit = 0.;
  for (int i = 0; i < 4; i++) lit += peek(i, p, wide, tall) / 4.;
  float first = pooled(lit, fold, whole);
  if (first > .001 && first < .999) {
    lit *= 4.;
    for (int i = 4; i < SHADE_SPOTS; i++) lit += peek(i, p, wide, tall);
    lit /= float(SHADE_SPOTS);
  }
  return pooled(lit, fold, whole) * skim;
}

// How much of the lamp reaches this spot. A sheet lit from behind takes its
// light on the other face. \`leaves\` is asked for in one place only, because each
// one is a copy of all that code, to build and to draw.
float shade(vec3 n){
  if (shelter >= 1.) return 1.;
  float lit;
  if (kind == PAPER || kind == WINDOW) lit = smoothstep(0., .15, abs(dot(n, lamp)));
  else {
    float wide = length(fwidth(st)) * ${BARE.studs.toFixed(1)};
    lit = mapped(n);
    if (isPlate()) lit = both(lit, plate(wide));
  }
  return kind == LEATHER ? lit : lit * leaves(at);
}
`
