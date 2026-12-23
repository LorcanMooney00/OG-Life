import type { Frame, Item, Program, Stage } from '../renderer'
import { BRASS, head, LEATHER, PLAIN, WOOD } from '../shaders'
import { lamp } from './lamp'
import type { Shadows } from './shadow'
import { along, surface } from './surface'

/** The most the halo can ever add. */
const HALO = [0.09, 0.05, 0.016]
/** What foil gives the halo, at rest and once its book is lifted. */
const REST = 0.02
const LIFTED = 0.25
/**
 * And what it adds when it throws back the lamp. A spine only ever catches it
 * in a few small spots, but a cover does so all at once, title and all.
 */
const GLINT = 3
const SWEEP = 0.45
/** Light added to the foil itself while its book is lifted. */
const WARM = [0.2, 0.07, 0.01]
/** How far the halo spreads, in dots of the glow picture. */
const SPREAD = 1.5

const glsl = (...n: number[]) =>
  `${n.length > 1 ? 'vec' + n.length : ''}(${n.map((x) => x.toFixed(4)).join()})`

// How squarely a surface throws the lamp back at the reader.
const shine = `
float shine(vec3 p, vec3 n){
  float s = smoothstep(.86, 1., dot(reflect(normalize(p - vec3(0, 0, eye)), normalize(n)), toward(p)));
  return s * s;
}`

const corners = `#version 300 es
${along}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec4 model[4], camera[4];
uniform vec3 lamp, pool;
uniform float eye, settle;
out vec3 at, facing;
out vec2 st;
out float corner;
${lamp}
${shine}
void main(){
  vec4 world = ALONG(model, position) + model[3];
  at = world.xyz;
  facing = ALONG(model, normal).xyz;
  st = uv;
  corner = shine(at, facing);
  gl_Position = ALONG(camera, world) + camera[3];
}`

// Everything but gold is drawn black, so that covers and pages hide it.
const gold = `
uniform highp sampler2D depths;
in float corner;
out vec4 result;
${lamp}
${shine}
void main(){
  result = vec4(0, 0, 0, 1);
  if (kind != LEATHER && kind != BRASS) return;
  // Read the artwork softer than it is seen, or thin lines would flicker as
  // they move from one dot to the next.
  vec2 across = dFdx(st) * vec2(textureSize(art, 0)), down = dFdy(st) * vec2(textureSize(art, 0));
  float soft = .5 * log2(max(dot(across, across), dot(down, down))) + .75;
  float foil = kind == BRASS ? 1. : textureLod(art, st, soft).g;
  // The curve of a spine is finer than a dot too, so use its corners there.
  bool curved = any(greaterThan(fwidth(facing), vec3(.01)));
  float glint = curved ? ${glsl(GLINT)} * corner : ${glsl(SWEEP)} * shine(at, facing);
  if (foil < .004) return;
  // This is about to be blurred, so one look at the shadows is enough, and a
  // plain one makes this quicker to build.
  vec3 off = at + normalize(facing) * 4., p = (ALONG(light, off) + light[3]).xyz * .5 + .5;
  float lit = mix(step(p.z, textureLod(depths, p.xy, 0.).r), 1., shelter);
  float falloff = pooling(at);
  float light = (${glsl(REST)} + glint) * falloff * lit * dim * (kind == BRASS ? .4 : 1.);
  light += ${glsl(LIFTED)} * warmth * (.4 + .6 * lit);
  result.r = foil * (1. - exp(-light));
}`

const reach = 3
const bell = (i: number) => Math.exp((-i * i) / (2 * SPREAD * SPREAD))
// Reading between two dots takes both of them for the price of one.
const pairs = Array.from({ length: reach }, (_, i) =>
  i ? bell(2 * i - 1) + bell(2 * i) : 1,
)
const total = 2 * pairs.reduce((sum, n) => sum + n) - 1

/** One of the jobs in `whole`. `source` is the gold, or the last pass over it. */
export const blur = `
uniform vec2 next; // From one dot of the glow to the next.
uniform float last;
const float weights[${reach}] = float[](${pairs.map((n) => glsl(n / total)).join()});
vec4 blur(){
  float sum = texture(source, spot).r * weights[0];
  for (int i = 1; i < ${reach}; i++) {
    vec2 o = next * (float(i) * 2. - .5);
    sum += (texture(source, spot + o).r + texture(source, spot - o).r) * weights[i];
  }
  // Level off, so broad letters do not outshine a thin line.
  return vec4(mix(sum, 1. - exp(-sum / .1), last), 0, 0, 1);
}
`

/** The soft glow around bright gold, for the main picture to add. */
export class Bloom {
  readonly programs: Program[]
  private stage: Stage
  private shadows: Shadows
  private gold: Program
  private pictures: WebGLTexture[]
  private targets: WebGLFramebuffer[]
  private depth: WebGLRenderbuffer
  private width = 0
  private height = 0
  private strength = 0

  constructor(stage: Stage, shadows: Shadows) {
    const { gl, phone } = stage
    this.stage = stage
    this.shadows = shadows
    this.gold = stage.program(corners, head(phone) + surface + gold)
    this.programs = [this.gold]
    this.pictures = [gl.createTexture(), gl.createTexture()]
    // One for each picture, and one more for the gold, which needs depth. The
    // blur does without and has the same kind of picture as the survey, since
    // a device gets its shader ready all over again for every other kind.
    this.targets = [0, 1, 2].map(() => gl.createFramebuffer())
    this.depth = gl.createRenderbuffer()
  }

  private resize(width: number, height: number) {
    const { gl } = this.stage
    this.width = width
    this.height = height
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height)
    gl.activeTexture(gl.TEXTURE7)
    for (const picture of this.pictures) {
      gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGB10_A2,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_INT_2_10_10_10_REV,
        null,
      )
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value)
    }
    this.targets.forEach((target, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        this.pictures[i % 2],
        0,
      )
    })
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      this.depth,
    )
  }

  /**
   * Draws the gold at about a quarter size and blurs it. This goes before the
   * main picture because leaving the canvas and coming back is slow on phones.
   */
  gather(frame: Frame) {
    // The cover tips past the lamp as soon as the page starts to come closer.
    // What gold is left then glows too faintly to see.
    this.strength = Math.max(0, 1 - frame.view.settle / 0.005)
    if (!this.strength) return
    const { gl, phone } = this.stage
    const { gold } = this
    const { items, view, width, height } = frame
    // Two units of the shelf to a dot, so the halo keeps in step with the books.
    const dot = Math.max(
      2 * Math.min(width / 372, height / 800),
      Math.sqrt((width * height) / (phone ? 1.2e5 : 3e5)),
    )
    const [w, h] = [Math.round(width / dot), Math.round(height / dot)]
    if (w !== this.width || h !== this.height) this.resize(w, h)

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[2])
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    // Keep the border black, or gold would flash as it left the screen.
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(1, 1, w - 2, h - 2)
    gl.useProgram(gold.program)
    gl.uniform4fv(gold.at('camera'), frame.camera)
    gl.uniform3fv(gold.at('lamp'), frame.lamp)
    gl.uniform3fv(gold.at('hung'), frame.hung)
    gl.uniform3fv(gold.at('pool'), view.pool)
    gl.uniform1f(gold.at('eye'), frame.eye)
    gl.uniform1f(gold.at('settle'), view.settle)
    gl.uniform1f(gold.at('dim'), view.dim)
    gl.uniform2fv(gold.at('form'), view.form ?? [0, 0])
    this.shadows.bind(gold)
    // Wood only ever stands behind the gold. The rest can be plain shapes.
    const shiny = ({ kind }: Item) => kind === LEATHER || kind === BRASS
    for (const held of [false, true]) {
      const now = items.filter(
        (item) => !!item.held === held && item.kind !== WOOD,
      )
      this.stage.dressed(now.filter(shiny), gold)
      gl.uniform1i(gold.at('kind'), PLAIN)
      this.stage.shapes(
        now.filter((item) => !shiny(item)),
        gold,
      )
    }
    this.shadows.release()
    gl.disable(gl.SCISSOR_TEST)

    gl.disable(gl.DEPTH_TEST)
    const whole = this.stage.whole('blur')
    for (const from of [0, 1]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[1 - from])
      this.stage.texture(whole, 7, 'source', this.pictures[from])
      gl.uniform2f(whole.at('next'), from ? 0 : 1 / w, from ? 1 / h : 0)
      gl.uniform1f(whole.at('last'), from)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.enable(gl.DEPTH_TEST)
  }

  /** Hands the main picture what `halo` reads. Uses texture unit 7. */
  bind(main: Program) {
    const { gl, canvas } = this.stage
    this.stage.texture(main, 7, 'glow', this.pictures[0])
    gl.uniform3f(
      main.at('glowing'),
      this.strength,
      1 / canvas.width,
      1 / canvas.height,
    )
  }
}

export const bloom = `
uniform sampler2D glow; // How bright the gold near here is.
uniform vec3 glowing;   // How strong that is, or 0 for none, then the size of a pixel.

// The halo is in the reader's eye and not on any surface, so it goes on last.
vec3 halo(){
  if (glowing.x <= 0.) return vec3(0);
  return textureLod(glow, gl_FragCoord.xy * glowing.yz, 0.).r * glowing.x * ${glsl(...HALO)};
}

// Light given off by the surface itself. Nothing here truly glows, but the
// foil of a chosen book warms a little as it is lifted.
vec3 emissive(Surface s, vec3 v, float lit, float falloff){
  return ${glsl(...WARM)} * (s.gold * warmth * falloff * (.4 + .6 * lit));
}
`
