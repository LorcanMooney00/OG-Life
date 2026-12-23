import type { Frame, Item, Program, Stage } from '../renderer'
import { BRASS, head, LEATHER, PLAIN, WOOD } from '../shaders'
import type { Shadows } from './shadow'
import { surface } from './surface'

/** The most the halo can ever add, close to the gold and further out. */
const NEAR = [0.09, 0.05, 0.016]
const FAR = [0.036, 0.018, 0.005]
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
/** How far each halo spreads, in dots of the glow picture. */
const TIGHT = 1.5
const WIDE = 5

const glsl = (...n: number[]) =>
  `${n.length > 1 ? 'vec' + n.length : ''}(${n.map((x) => x.toFixed(4)).join()})`

// How squarely a surface throws the lamp back at the reader.
const shine = `
float shine(vec3 p, vec3 n){
  float s = smoothstep(.86, 1., dot(reflect(normalize(p - vec3(0, 0, eye)), normalize(n)), lamp));
  return s * s;
}`

const corners = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat4 model, camera;
uniform vec3 lamp;
uniform float eye;
out vec3 at, facing;
out vec2 st;
out float corner;
${shine}
void main(){
  vec4 world = model * vec4(position, 1.);
  at = world.xyz;
  facing = mat3(model) * normal;
  st = uv;
  corner = shine(at, facing);
  gl_Position = camera * world;
}`

// Everything but gold is drawn black, so that covers and pages hide it.
const gold = `
uniform sampler2DShadow shadows;
in float corner;
out vec4 result;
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
  // This is about to be blurred, so one look at the shadows is enough.
  vec3 p = (light * vec4(at + normalize(facing) * 4., 1.)).xyz * .5 + .5;
  float lit = mix(textureLod(shadows, p, 0.), 1., shelter);
  vec2 away = (at.xy - pool.xy) / pool.z;
  float falloff = mix(mix(.13, 1., exp(-dot(away, away))), 1., settle);
  float light = (${glsl(REST)} + glint) * falloff * lit * dim * (kind == BRASS ? .4 : 1.);
  light += ${glsl(LIFTED)} * warmth * (.4 + .6 * lit);
  result.rg = vec2(foil * (1. - exp(-light)));
}`

// One triangle that covers the whole picture.
const cover = `#version 300 es
out vec2 spot;
void main(){
  spot = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(spot * 2. - 1., 0, 1);
}`

/** Both halos are blurred at once, the near one in red and the far in green. */
function blur() {
  const reach = 6
  const weights = [TIGHT, WIDE].map((wide) => {
    const bell = (i: number) => Math.exp((-i * i) / (2 * wide * wide))
    // Reading between two dots takes both of them for the price of one.
    const pairs = Array.from({ length: reach }, (_, i) =>
      i ? bell(2 * i - 1) + bell(2 * i) : 1,
    )
    const total = 2 * pairs.reduce((sum, n) => sum + n) - 1
    return pairs.map((n) => n / total)
  })
  return `
uniform sampler2D glow;
uniform vec2 along;
uniform float last;
in vec2 spot;
out vec4 result;
const vec2 weights[${reach}] = vec2[](${weights[0].map((n, i) => glsl(n, weights[1][i])).join()});
void main(){
  vec2 sum = texture(glow, spot).rg * weights[0];
  for (int i = 1; i < ${reach}; i++) {
    vec2 o = along * (float(i) * 2. - .5);
    sum += (texture(glow, spot + o).rg + texture(glow, spot - o).rg) * weights[i];
  }
  // Level off, so broad letters do not outshine a thin line.
  result = vec4(mix(sum, 1. - exp(-sum / vec2(.1, .05)), last), 0, 1);
}`
}

/** The soft glow around bright gold, for the main picture to add. */
export class Bloom {
  readonly programs: Program[]
  private stage: Stage
  private shadows: Shadows
  private gold: Program
  private blur: Program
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
    const top = head(phone)
    this.gold = stage.program(corners, top + surface + gold)
    this.blur = stage.program(cover, top + blur())
    this.programs = [this.gold, this.blur]
    this.pictures = [gl.createTexture(), gl.createTexture()]
    this.targets = [gl.createFramebuffer(), gl.createFramebuffer()]
    this.depth = gl.createRenderbuffer()
  }

  private resize(width: number, height: number) {
    const { gl } = this.stage
    this.width = width
    this.height = height
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height)
    gl.activeTexture(gl.TEXTURE7)
    this.pictures.forEach((picture, i) => {
      gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      )
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[i])
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        picture,
        0,
      )
      if (!i)
        gl.framebufferRenderbuffer(
          gl.FRAMEBUFFER,
          gl.DEPTH_ATTACHMENT,
          gl.RENDERBUFFER,
          this.depth,
        )
    })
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
    const { gold, blur } = this
    const { items, view, width, height } = frame
    // Two units of the shelf to a dot, so the halo keeps in step with the books.
    const dot = Math.max(
      2 * Math.min(width / 372, height / 800),
      Math.sqrt((width * height) / (phone ? 1.2e5 : 3e5)),
    )
    const [w, h] = [Math.round(width / dot), Math.round(height / dot)]
    if (w !== this.width || h !== this.height) this.resize(w, h)

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[0])
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    // Keep the border black, or gold would flash as it left the screen.
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(1, 1, w - 2, h - 2)
    gl.useProgram(gold.program)
    gl.uniformMatrix4fv(gold.at('camera'), false, frame.camera)
    gl.uniform3fv(gold.at('lamp'), frame.lamp)
    gl.uniform3fv(gold.at('pool'), view.pool)
    gl.uniform1f(gold.at('eye'), frame.eye)
    gl.uniform1f(gold.at('settle'), view.settle)
    gl.uniform1f(gold.at('dim'), view.dim)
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
    gl.useProgram(blur.program)
    for (const from of [0, 1]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[1 - from])
      this.stage.texture(blur, 7, 'glow', this.pictures[from])
      gl.uniform2f(blur.at('along'), from ? 0 : 1 / w, from ? 1 / h : 0)
      gl.uniform1f(blur.at('last'), from)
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
uniform sampler2D glow; // How bright the gold near here is, blurred a little and a lot.
uniform vec3 glowing;   // How strong that is, or 0 for none, then the size of a pixel.

// The halo is in the reader's eye and not on any surface, so it goes on last.
vec3 halo(){
  if (glowing.x <= 0.) return vec3(0);
  vec2 g = textureLod(glow, gl_FragCoord.xy * glowing.yz, 0.).rg * glowing.x;
  return g.x * ${glsl(...NEAR)} + g.y * ${glsl(...FAR)};
}

// Light given off by the surface itself. Nothing here truly glows, but the
// foil of a chosen book warms a little as it is lifted.
vec3 emissive(Surface s, vec3 v, float lit, float falloff){
  return ${glsl(...WARM)} * (s.gold * warmth * falloff * (.4 + .6 * lit));
}
`
